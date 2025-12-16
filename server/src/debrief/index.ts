// server/src/index.ts
// Main Express + Socket.IO server

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import {
  ServerToClientEvents,
  ClientToServerEvents,
  GameConfig,
  GameLevel,
  TeamInputs,
  TeamState,
  Notification,
  LeaderboardEntry,
} from './types';
import { gameRepository } from './repository/GameRepository';
import { createInitialTeamState } from './game/initialState';
import { processRandomEvents, getEventConfig } from './game/events';
import { SeededRandom } from './utils/randomSeed';
import { processQuarter, calculateWinner, calculatePayrollCommitment } from './game/engine';

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    games: gameRepository.getGameCount(),
    timestamp: new Date().toISOString(),
  });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Create new game
  socket.on('createGame', (configData, callback) => {
    try {
      const gameId = uuidv4();
      const randomSeed = Date.now();
      
      const config: GameConfig = {
        ...configData,
        gameId,
        randomSeed,
        events: getEventConfig(configData.level),
      };

      const game = gameRepository.createGame(config);
      socket.join(gameId);
      
      console.log(`Game created: ${gameId} - ${config.gameName}`);
      callback(gameId);
      
      io.to(gameId).emit('gameCreated', gameId);
    } catch (error) {
      console.error('Error creating game:', error);
      socket.emit('error', 'Failed to create game');
    }
  });

  // Join existing game
  socket.on('joinGame', (gameId: string, companyName: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      if (!game) {
        socket.emit('error', 'Game not found');
        return;
      }

      // Create new team state
      const random = new SeededRandom(Date.now() + Math.random());
      const teamState = createInitialTeamState(
        uuidv4(),
        companyName,
        game.config.level as GameLevel,
        random,
        game.config.numberOfTeams
      );

      // Set the team's quarter to match the game
      teamState.quarter = game.currentQuarter;      
      
      // Add team to game
      gameRepository.addTeam(gameId, teamState);
      
      // Join socket rooms
      socket.join(gameId);
      socket.join(teamState.teamId);
      
      console.log(`Team joined: ${companyName} -> ${gameId}`);
      
      io.to(gameId).emit('inputsSubmitted');
      callback(teamState);
    } catch (error) {
      console.error('Error joining game:', error);
      socket.emit('error', 'Failed to join game');
    }
  });

  // Submit team inputs for current quarter
  socket.on('submitInputs', (gameId, teamId, inputs) => {
    try {
      const game = gameRepository.getGame(gameId);
      const team = gameRepository.getTeam(gameId, teamId);
      
      if (!game || !team) {
        socket.emit('error', 'Game or team not found');
        return;
      }

      if (game.gameEnded) {
        socket.emit('error', 'Cannot submit inputs - game has ended');
        return;
      }

      if (team.isBankrupt) {
        socket.emit('error', 'Cannot submit inputs - team is bankrupt');
        return;
      }

      // Update team's current inputs and mark as submitted
      gameRepository.updateTeam(gameId, teamId, {
        currentInputs: inputs,
        submittedThisQuarter: true,
      });

      console.log(`Inputs submitted: ${team.companyName} Q${game.currentQuarter}`);
      io.to(gameId).emit('inputsSubmitted', teamId);

      // Check if all teams have submitted
      if (gameRepository.checkAllTeamsSubmitted(gameId)) {
        console.log(`All teams submitted for Q${game.currentQuarter}, processing...`);
        processQuarterForAllTeams(gameId);
      }
    } catch (error) {
      console.error('Error submitting inputs:', error);
      socket.emit('error', 'Failed to submit inputs');
    }
  });

  // Start new quarter (facilitator action)
  socket.on('startQuarter', (gameId) => {
    try {
      const game = gameRepository.getGame(gameId);
      
      if (!game) {
        socket.emit('error', 'Game not found');
        return;
      }

      if (game.currentQuarter >= game.config.maxQuarters) {
        endGame(gameId);
        return;
      }

      const nextQuarter = game.currentQuarter + 1;
      gameRepository.updateGame(gameId, { currentQuarter: nextQuarter });

      // Reset submission status for all teams
      game.teams.forEach((team) => {
        gameRepository.updateTeam(gameId, team.teamId, { submittedThisQuarter: false });
      });

      const marketBrief = generateMarketBrief(game, nextQuarter);
      
      console.log(`Starting Q${nextQuarter} for game ${gameId}`);
      io.to(gameId).emit('quarterStarted', nextQuarter, marketBrief);
    } catch (error) {
      console.error('Error starting quarter:', error);
      socket.emit('error', 'Failed to start quarter');
    }
  });

  // End game early
  socket.on('endGame', (gameId) => {
    try {
      endGame(gameId);
    } catch (error) {
      console.error('Error ending game:', error);
      socket.emit('error', 'Failed to end game');
    }
  });

  // Get current game state
  socket.on('getGameState', (gameId, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      if (game) {
        // Convert teams Map and activeEvents to arrays before sending
        const gameStateToSend = {
          ...game,
          teams: Array.from(game.teams.values()),
          activeEvents: Array.isArray(game.activeEvents) ? game.activeEvents : [],
        };
        callback(gameStateToSend as any);
      } else {
        socket.emit('error', 'Game not found');
      }
    } catch (error) {
      console.error('Error getting game state:', error);
      socket.emit('error', 'Failed to get game state');
    }
  });

  // Get current team state
  socket.on('getTeamState', (gameId: string, teamId: string, callback) => {
    try {
      const team = gameRepository.getTeam(gameId, teamId);
      if (team) {
        callback(team);
      } else {
        socket.emit('error', 'Team not found');
      }
    } catch (error) {
      console.error('Error getting team state:', error);
      socket.emit('error', 'Failed to get team state');
    }
  });

  // Export game for backup
  socket.on('exportGame', (gameId: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      if (game) {
        // Convert Map to object for JSON serialization
        const exportData = {
          ...game,
          teams: Array.from(game.teams.entries()).map(([teamId, team]) => ({
            teamId,
            ...team,
          })),
          exportedAt: new Date().toISOString(),
          version: '1.0',
        };
        console.log(`Game exported: ${gameId}`);
        callback(exportData);
      } else {
        socket.emit('error', 'Game not found');
      }
    } catch (error) {
      console.error('Error exporting game:', error);
      socket.emit('error', 'Failed to export game');
    }
  });

  // Import game from backup
  socket.on('importGame', (gameId: string, gameData: any, callback) => {
    try {
      // Convert teams array back to Map
      const teamsMap = new Map();
      gameData.teams.forEach((team: any) => {
        const { teamId, ...teamData } = team;
        teamsMap.set(teamId, teamData);
      });

      const restoredGame = {
        ...gameData,
        teams: teamsMap,
      };

      // Replace the game in repository
      gameRepository.updateGame(gameId, restoredGame as any);
      
      console.log(`Game restored: ${gameId} from ${gameData.exportedAt}`);
      
      // Notify all clients to refresh
      io.to(gameId).emit('gameRestored');
      
      callback({ success: true });
    } catch (error) {
      console.error('Error importing game:', error);
      socket.emit('error', 'Failed to import game');
      callback({ success: false, error: 'Failed to restore game' });
    }
  });

  // Force refresh all teams (emergency sync)
  socket.on('forceRefreshAllTeams', (gameId: string) => {
    try {
      console.log(`Facilitator forcing refresh for all teams in game ${gameId}`);
      io.to(gameId).emit('forceRefresh');
    } catch (error) {
      console.error('Error forcing refresh:', error);
      socket.emit('error', 'Failed to force refresh');
    }
  });

  // Reset team submission status
  socket.on('resetTeamSubmission', (gameId: string, teamId: string, callback) => {
    try {
      const team = gameRepository.getTeam(gameId, teamId);
      if (team) {
        gameRepository.updateTeam(gameId, teamId, { submittedThisQuarter: false });
        console.log(`Reset submission for team ${team.companyName}`);
        io.to(gameId).emit('inputsSubmitted'); // Notify facilitator to refresh
        callback({ success: true });
      } else {
        callback({ success: false, error: 'Team not found' });
      }
    } catch (error) {
      console.error('Error resetting submission:', error);
      callback({ success: false, error: 'Failed to reset submission' });
    }
  });

  // Force advance to next quarter (emergency skip)
  socket.on('forceAdvanceQuarter', (gameId: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      if (!game) {
        callback({ success: false, error: 'Game not found' });
        return;
      }

      if (game.currentQuarter >= game.config.maxQuarters) {
        callback({ success: false, error: 'Game is already at max quarters' });
        return;
      }

      console.log(`Facilitator forcing quarter processing for game ${gameId}`);
      
      // Just run the normal quarter processing
      processQuarterForAllTeams(gameId);
      
      callback({ success: true });
    } catch (error) {
      console.error('Error forcing quarter advance:', error);
      callback({ success: false, error: 'Failed to advance quarter' });
    }
  });

  // Ping handler for latency measurement
  socket.on('ping', (callback) => {
    callback(); // Simply respond immediately
  });

  // Reconnect team to rooms after navigation
  socket.on('reconnectTeam', (gameId: string, teamId: string) => {
    socket.join(gameId);
    socket.join(teamId);
    console.log(`Team reconnected to rooms: ${teamId} -> ${gameId}`);
  });

  // Reconnect facilitator to game room
  socket.on('reconnectFacilitator', (gameId: string) => {
    socket.join(gameId);
    console.log(`Facilitator reconnected to game: ${gameId}`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

/**
 * Process quarter calculations for all teams
 * 
 * FIXED: Now processes all teams first, THEN calculates market share
 * so all teams have consistent data for the calculation.
 * Bankrupt teams are excluded from market share - their share redistributes to remaining teams.
 */
function processQuarterForAllTeams(gameId: string): void {
  const game = gameRepository.getGame(gameId);
  if (!game) return;

  const random = new SeededRandom(game.config.randomSeed + game.currentQuarter);
  const allTeams = gameRepository.getAllTeams(gameId);

  // Process random events
  const updatedEvents = processRandomEvents(
    game.currentQuarter,
    game.config,
    game.activeEvents,
    random
  );
  
  // DEBUG: Log active events for this quarter
  const activeEventTypes = updatedEvents.filter(e => e.active).map(e => e.type);
  console.log(`Q${game.currentQuarter} Active Events for ALL teams:`, activeEventTypes);
  
  gameRepository.updateGame(gameId, { activeEvents: updatedEvents });

  // ============================================
  // STEP 1: Process all teams and collect results (don't save yet)
  // ============================================
  const processedTeams: TeamState[] = [];
  const teamNotifications: Map<string, Notification[]> = new Map();
  
  allTeams.forEach((team) => {
    try {
      // Skip bankrupt teams - they don't process
      if (team.isBankrupt) {
        processedTeams.push(team);
        teamNotifications.set(team.teamId, [{
          id: uuidv4(),
          quarter: team.quarter,
          type: 'warning',
          title: 'Bankrupt',
          message: `${team.companyName} is bankrupt and cannot continue.`,
          timestamp: Date.now(),
        }]);
        return;
      }

      // Deep clone events to prevent mutation
      const teamEvents = JSON.parse(JSON.stringify(updatedEvents));
      
      // DEBUG: Log what each team receives
      console.log(`Processing ${team.companyName}: Q${team.quarter}, Events:`, teamEvents.filter((e: any) => e.active).map((e: any) => e.type));
      
      const updatedTeam = processQuarter(
        team,
        team.currentInputs,
        allTeams,
        teamEvents,
        game.config.level,
        random
      );

      processedTeams.push(updatedTeam);

      // Generate notifications
      const notifications = generateNotifications(updatedTeam, teamEvents);
      teamNotifications.set(updatedTeam.teamId, notifications);
      
    } catch (error) {
      console.error(`Error processing team ${team.companyName}:`, error);
      processedTeams.push(team); // Keep original on error
    }
  });

  // ============================================
  // STEP 2: Calculate market share using ALL teams' NEW data
  // EXCLUDE bankrupt teams - their share redistributes to remaining teams
  // ============================================
  const totalUnits = processedTeams.reduce((sum, t) => {
    // Skip bankrupt teams - their units don't count toward total
    if (t.isBankrupt) return sum;
    const latest = t.incomeStatements[t.incomeStatements.length - 1];
    return sum + (latest?.unitsSold.total || 0);
  }, 0);

  console.log(`Total market units sold (excluding bankrupt): ${totalUnits}`);

  processedTeams.forEach(team => {
    // Bankrupt teams get 0% market share
    if (team.isBankrupt) {
      team.marketShare = 0;
      console.log(`${team.companyName} is bankrupt - market share: 0%`);
      return;
    }
    
    const latest = team.incomeStatements[team.incomeStatements.length - 1];
    const teamUnits = latest?.unitsSold.total || 0;
    team.marketShare = totalUnits > 0 ? teamUnits / totalUnits : 0;
    console.log(`${team.companyName} market share: ${(team.marketShare * 100).toFixed(1)}% (${teamUnits} units)`);
  });

  // ============================================
  // STEP 3: Save all teams with correct market shares
  // ============================================
  const nextQuarter = game.currentQuarter + 1;

  processedTeams.forEach(team => {
    gameRepository.updateTeam(gameId, team.teamId, {
      ...team,
      submittedThisQuarter: false,
      quarter: nextQuarter,
    });

    // Send results to team
    const notifications = teamNotifications.get(team.teamId) || [];
    io.to(team.teamId).emit('resultsReady', team, notifications);
    
    console.log(`Results ready: ${team.companyName} Q${game.currentQuarter}`);
  });

  // ============================================
  // STEP 4: Update game state and notify clients
  // ============================================
  gameRepository.updateGame(gameId, { currentQuarter: nextQuarter });

  console.log(`Advanced to Q${nextQuarter}`);
  
  // Notify all clients
  const marketBrief = generateMarketBrief(game, nextQuarter);
  io.to(gameId).emit('quarterStarted', nextQuarter, marketBrief);
  
  // Also send to each team individually to ensure they get it
  processedTeams.forEach((team) => {
    io.to(team.teamId).emit('quarterStarted', nextQuarter, marketBrief);
  });

  // Check if game should end
  if (nextQuarter > game.config.maxQuarters) {
    endGame(gameId);
  }
}

/**
 * End game and calculate winner
 */
function endGame(gameId: string): void {
  const game = gameRepository.getGame(gameId);
  if (!game) return;

  const allTeams = gameRepository.getAllTeams(gameId);
  const winnerId = calculateWinner(allTeams);
  
  gameRepository.updateGame(gameId, {
    gameEnded: true,
    winner: winnerId,
  });

  // Calculate leaderboard (exclude bankrupt teams from revenue total for market share calc)
  const activeTeams = allTeams.filter(t => !t.isBankrupt);
  const totalQ8Revenue = activeTeams.reduce(
    (sum, t) => sum + (t.incomeStatements[7]?.netRevenue || t.incomeStatements[t.incomeStatements.length - 1].netRevenue),
    0
  );

  const leaderboard: LeaderboardEntry[] = allTeams.map((team) => {
    const q8Income = team.incomeStatements[7] || team.incomeStatements[team.incomeStatements.length - 1];
    const q1Units = team.incomeStatements[0].unitsSold.total;
    const q8Units = q8Income.unitsSold.total;
    const growth = ((q8Units - q1Units) / q1Units) * 100;
    
    // Bankrupt teams get 0% market share
    const marketShare = team.isBankrupt ? 0 : (q8Income.netRevenue / totalQ8Revenue) * 100;
    const cash = team.balanceSheets[team.balanceSheets.length - 1].cash;

    return {
      teamId: team.teamId,
      companyName: team.companyName,
      cumulativeProfit: team.cumulativeProfit,
      marketShare,
      overallGrowth: growth,
      cashOnHand: cash,
      totalScore: 0, // Will be calculated client-side for display
    };
  });

  leaderboard.sort((a, b) => b.cumulativeProfit - a.cumulativeProfit);

  console.log(`Game ended: ${gameId}. Winner: ${game.teams.get(winnerId)?.companyName}`);
  io.to(gameId).emit('gameEnded', leaderboard);
}

/**
 * Generate market brief for quarter
 */
function generateMarketBrief(game: any, quarter: number): string {
  let brief = `**Quarter ${quarter} Market Brief**\n\n`;
  brief += `The bicycle market continues to evolve with ${game.teams.size} competitors vying for market share.\n\n`;
  
  if (quarter === 3 || quarter === 4) {
    brief += `💡 **Strategic Opportunity**: Consider expanding capacity with a second factory ($50M investment).\n\n`;
  }
  
  if (quarter >= 4) {
    brief += `⚠️ **Market Conditions**: Be prepared for potential disruptions in Q${quarter}-Q6.\n\n`;
  }
  
  if (quarter === 5) {
    brief += `🏦 **Debt Covenant**: All Q1 convertible debt must be repaid this quarter.\n\n`;
  }
  
  if (quarter === 8) {
    brief += `🏁 **Final Quarter**: This is your last chance to maximize profit, market share, and cash position!\n\n`;
  }

  return brief;
}

/**
 * Generate notifications for team
 */
function generateNotifications(team: any, events: any[]): Notification[] {
  const notifications: Notification[] = [];
  const latestIncome = team.incomeStatements[team.incomeStatements.length - 1];

  // Profit notification
  if (latestIncome.netIncome > 0) {
    notifications.push({
      id: uuidv4(),
      quarter: team.quarter,
      type: 'success',
      title: 'Profitable Quarter',
      message: `Net income: $${(latestIncome.netIncome / 1000000).toFixed(2)}M`,
      timestamp: Date.now(),
    });
  } else {
    notifications.push({
      id: uuidv4(),
      quarter: team.quarter,
      type: 'warning',
      title: 'Loss This Quarter',
      message: `Net loss: $${Math.abs(latestIncome.netIncome / 1000000).toFixed(2)}M`,
      timestamp: Date.now(),
    });
  }

  // Payroll commitment notification
  const payrollCommitment = calculatePayrollCommitment(
    team.currentInputs,
    latestIncome.netRevenue,
    team.hasFactory2
  );
  
  notifications.push({
    id: uuidv4(),
    quarter: team.quarter,
    type: 'info',
    title: 'Next Quarter Payroll',
    message: `💼 Estimated payroll commitment: $${(payrollCommitment / 1000000).toFixed(2)}M. Ensure sufficient cash to avoid bankruptcy.`,
    timestamp: Date.now(),
  });

  // Factory 2 opportunity notification (Q3 and Q4 only, Level 3 only)
  if ((team.quarter === 3 || team.quarter === 4) && !team.hasFactory2 && team.level === 3) {
    notifications.push({
      id: uuidv4(),
      quarter: team.quarter,
      type: 'info',
      title: '🏭 Factory Expansion Available',
      message: `You can now invest $50M to build a second factory, doubling your production capacity to 100,000 units per quarter. This opportunity is only available in Q${team.quarter === 3 ? '3 and Q4' : '4'}.`,
      timestamp: Date.now(),
    });
  }

  // Bankruptcy warning
  const latestBalance = team.balanceSheets[team.balanceSheets.length - 1];
  if (latestBalance.cash < 5000000 && latestBalance.cash > 0) {
    notifications.push({
      id: uuidv4(),
      quarter: team.quarter,
      type: 'warning',
      title: '⚠️ Low Cash Warning',
      message: `Cash is critically low at $${(latestBalance.cash / 1000000).toFixed(2)}M. Consider reducing expenses or taking on debt.`,
      timestamp: Date.now(),
    });
  }

  // Event notifications
  events.forEach((event) => {
    if (event.active) {
      let message = '';
      switch (event.type) {
        case 'laborStrike':
          message = '⚠️ Labor strike! Production capacity reduced by 50%.';
          break;
        case 'materialPriceIncrease':
          message = '📈 Raw material prices increased by 20%.';
          break;
        case 'demandSpike':
          message = '🚀 Market demand surged by 20%!';
          break;
      }
      
      if (message) {
        notifications.push({
          id: uuidv4(),
          quarter: team.quarter,
          type: 'event',
          title: 'Market Event',
          message,
          timestamp: Date.now(),
        });
      }
    }
  });

  return notifications;
}

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`\n🚀 Market Masters server running on port ${PORT}`);
  console.log(`📊 Socket.IO ready for multiplayer connections\n`);
});
