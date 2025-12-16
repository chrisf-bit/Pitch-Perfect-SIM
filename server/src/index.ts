// server/src/index.ts
// Pitch Perfect Server - Market Masters style with session tokens and heartbeat

import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';

import { GameConfig, TeamState, TeamInputs, GameEvent, ClientOpportunity, LeaderboardEntry } from './types';
import { GameRepository, gameRepository } from './repository/GameRepository';
import { reportsRepository } from './repository/ReportsRepository';
import { processQuarter, getLeaderboard, getDefaultInputs } from './game/engine';
import { generateOpportunities } from './game/opportunities';
import { processRandomEvents, getEventConfig } from './game/events';
import { generateNotifications } from './game/notifications';
import { createInitialTeamState } from './game/initialState';
import { SeededRandom } from './utils/randomSeed';
import { generateTeamReport, generateAllTeamReports } from './game/insights';
import { generateFacilitatorPrompts, generateQuarterlyPrompts } from './debrief';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

const PORT = process.env.PORT || 3001;

// =============================================================================
// SESSION MANAGEMENT
// =============================================================================

interface TeamSession {
  sessionToken: string;
  teamId: string;
  gameId: string;
  companyName: string;
  socketId: string | null;
  lastSeen: number;
  isConnected: boolean;
}

// Map: sessionToken -> TeamSession
const teamSessions = new Map<string, TeamSession>();

// Map: gameId -> Set of sessionTokens
const gameSessions = new Map<string, Set<string>>();

// Map: socketId -> sessionToken (for quick lookup on disconnect)
const socketToSession = new Map<string, string>();

function generateSessionToken(): string {
  return uuidv4();
}

function createTeamSession(gameId: string, teamId: string, companyName: string, socketId: string): string {
  const sessionToken = generateSessionToken();
  
  const session: TeamSession = {
    sessionToken,
    teamId,
    gameId,
    companyName,
    socketId,
    lastSeen: Date.now(),
    isConnected: true,
  };
  
  teamSessions.set(sessionToken, session);
  socketToSession.set(socketId, sessionToken);
  
  // Track sessions per game
  if (!gameSessions.has(gameId)) {
    gameSessions.set(gameId, new Set());
  }
  gameSessions.get(gameId)!.add(sessionToken);
  
  console.log(`🎫 Session created for ${companyName} in game ${gameId}`);
  return sessionToken;
}

function getSessionByToken(token: string): TeamSession | undefined {
  return teamSessions.get(token);
}

function getSessionBySocketId(socketId: string): TeamSession | undefined {
  const token = socketToSession.get(socketId);
  return token ? teamSessions.get(token) : undefined;
}

function updateSessionSocket(sessionToken: string, socketId: string): void {
  const session = teamSessions.get(sessionToken);
  if (session) {
    // Remove old socket mapping if exists
    if (session.socketId) {
      socketToSession.delete(session.socketId);
    }
    session.socketId = socketId;
    session.lastSeen = Date.now();
    session.isConnected = true;
    socketToSession.set(socketId, sessionToken);
  }
}

function markSessionDisconnected(socketId: string): void {
  const token = socketToSession.get(socketId);
  if (token) {
    const session = teamSessions.get(token);
    if (session) {
      session.isConnected = false;
      session.lastSeen = Date.now();
    }
    socketToSession.delete(socketId);
  }
}

function getGameConnectionStatus(gameId: string): Array<{ teamId: string; companyName: string; isConnected: boolean; lastSeen: number }> {
  const sessionTokens = gameSessions.get(gameId);
  if (!sessionTokens) return [];
  
  return Array.from(sessionTokens).map(token => {
    const session = teamSessions.get(token)!;
    return {
      teamId: session.teamId,
      companyName: session.companyName,
      isConnected: session.isConnected,
      lastSeen: session.lastSeen,
    };
  });
}

// =============================================================================
// SOCKET HANDLERS
// =============================================================================

io.on('connection', (socket) => {
  console.log(`✅ Client connected: ${socket.id}`);

  // =====================================================
  // PING/PONG for heartbeat
  // =====================================================
  socket.on('ping', (callback) => {
    if (callback) callback();
  });

  // =====================================================
  // CREATE GAME (Facilitator)
  // =====================================================
  socket.on('createGame', (configData, callback) => {
    try {
      const gameId = uuidv4().slice(0, 8).toUpperCase();
      const randomSeed = Date.now();
      
      const config: GameConfig = {
        gameId,
        gameName: configData.gameName || 'Pitch Perfect Game',
        level: configData.level || 2,
        numberOfTeams: configData.numberOfTeams || 4,
        maxQuarters: configData.maxQuarters || 8,
        randomSeed,
        events: getEventConfig(configData.level || 2),
      };

      const game = gameRepository.createGame(config);
      
      // Generate initial opportunities
      const random = new SeededRandom(randomSeed);
      const opportunities = generateOpportunities(1, config.level, random);
      gameRepository.setOpportunities(gameId, opportunities);
      
      // Join the facilitator room
      socket.join(gameId);
      socket.join(`${gameId}-facilitator`);
      
      console.log(`🎮 Game created: ${gameId} by facilitator ${socket.id}`);
      
      callback({ gameId });
    } catch (error) {
      console.error('Error creating game:', error);
      callback({ error: 'Failed to create game' });
    }
  });

  // =====================================================
  // JOIN GAME (Team)
  // =====================================================
  socket.on('joinGame', (gameId: string, companyName: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      
      if (!game) {
        callback({ error: 'Game not found. Please check the Game ID.' });
        return;
      }
      
      if (game.gameEnded) {
        callback({ error: 'Game has ended' });
        return;
      }
      
      // Check if team name already exists
      const existingTeams = gameRepository.getAllTeams(gameId);
      const existingTeam = existingTeams.find(t => 
        t.companyName.toLowerCase() === companyName.toLowerCase()
      );
      
      if (existingTeam) {
        callback({ error: 'Agency name already taken. Please choose a different name.' });
        return;
      }
      
      // Check max teams
      if (existingTeams.length >= game.config.numberOfTeams) {
        callback({ error: `Maximum ${game.config.numberOfTeams} teams allowed` });
        return;
      }
      
      // Create team
      const teamId = uuidv4().slice(0, 8).toUpperCase();
      const random = new SeededRandom(game.config.randomSeed + existingTeams.length);
      const teamState = createInitialTeamState(teamId, companyName, game.config.level, random);
      
      gameRepository.addTeam(gameId, teamState);
      
      // Create session
      const sessionToken = createTeamSession(gameId, teamId, companyName, socket.id);
      
      // Join socket rooms
      socket.join(gameId);
      socket.join(`${gameId}-${teamId}`);
      
      console.log(`👥 Team joined: ${companyName} (${teamId}) in game ${gameId}`);
      
      // Notify facilitator
      io.to(`${gameId}-facilitator`).emit('teamJoined', { 
        teamId, 
        companyName,
        connectionStatus: getGameConnectionStatus(gameId),
      });
      
      // Get current opportunities
      const opportunities = gameRepository.getOpportunities(gameId);
      const activeEvents = gameRepository.getActiveEvents(gameId);
      
      callback({ 
        success: true,
        teamState,
        sessionToken,
        opportunities,
        activeEvents,
      });
    } catch (error) {
      console.error('Error joining game:', error);
      callback({ error: 'Failed to join game' });
    }
  });

  // =====================================================
  // RECONNECT TEAM (Using session token)
  // =====================================================
  socket.on('reconnectWithToken', (sessionToken: string, callback) => {
    try {
      const session = getSessionByToken(sessionToken);
      
      if (!session) {
        callback({ error: 'Session expired. Please rejoin the game.' });
        return;
      }
      
      const { gameId, teamId } = session;
      const game = gameRepository.getGame(gameId);
      
      if (!game) {
        callback({ error: 'Game no longer exists' });
        return;
      }
      
      const teamState = gameRepository.getTeam(gameId, teamId);
      
      if (!teamState) {
        callback({ error: 'Team no longer exists' });
        return;
      }
      
      // Update session with new socket
      updateSessionSocket(sessionToken, socket.id);
      
      // Rejoin socket rooms
      socket.join(gameId);
      socket.join(`${gameId}-${teamId}`);
      
      const opportunities = gameRepository.getOpportunities(gameId);
      const activeEvents = gameRepository.getActiveEvents(gameId);
      
      console.log(`🔄 Team reconnected: ${session.companyName} (${teamId}) in game ${gameId}`);
      
      // Notify facilitator of reconnection
      io.to(`${gameId}-facilitator`).emit('teamReconnected', {
        teamId,
        companyName: session.companyName,
        connectionStatus: getGameConnectionStatus(gameId),
      });
      
      callback({
        success: true,
        teamState,
        gameId,
        opportunities,
        activeEvents,
        gameEnded: game.gameEnded,
      });
    } catch (error) {
      console.error('Error reconnecting:', error);
      callback({ error: 'Failed to reconnect' });
    }
  });

  // =====================================================
  // FACILITATOR RECONNECT
  // =====================================================
  socket.on('reconnectFacilitator', (gameId: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      
      if (!game) {
        if (callback) callback({ error: 'Game not found' });
        return;
      }
      
      socket.join(gameId);
      socket.join(`${gameId}-facilitator`);
      
      const teams = gameRepository.getAllTeams(gameId);
      const opportunities = gameRepository.getOpportunities(gameId);
      const activeEvents = gameRepository.getActiveEvents(gameId);
      
      console.log(`🔄 Facilitator reconnected to game ${gameId}`);
      
      if (callback) {
        callback({
          success: true,
          gameState: {
            config: game.config,
            currentQuarter: game.currentQuarter,
            teams,
            opportunities,
            activeEvents,
            allTeamsSubmitted: game.allTeamsSubmitted,
            gameStarted: game.gameStarted,
            gameEnded: game.gameEnded,
            winner: game.winner,
            connectionStatus: getGameConnectionStatus(gameId),
          },
        });
      }
    } catch (error) {
      console.error('Error reconnecting facilitator:', error);
      if (callback) callback({ error: 'Failed to reconnect' });
    }
  });

  // =====================================================
  // GET GAME STATE (Facilitator)
  // =====================================================
  socket.on('getGameState', (gameId: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      
      if (!game) {
        callback({ error: 'Game not found' });
        return;
      }
      
      const teams = gameRepository.getAllTeams(gameId);
      const opportunities = gameRepository.getOpportunities(gameId);
      const activeEvents = gameRepository.getActiveEvents(gameId);
      
      callback({
        config: game.config,
        currentQuarter: game.currentQuarter,
        teams,
        opportunities,
        activeEvents,
        allTeamsSubmitted: game.allTeamsSubmitted,
        gameStarted: game.gameStarted,
        gameEnded: game.gameEnded,
        winner: game.winner,
        connectionStatus: getGameConnectionStatus(gameId),
      });
    } catch (error) {
      console.error('Error getting game state:', error);
      callback({ error: 'Failed to get game state' });
    }
  });

  // =====================================================
  // GET TEAM STATE
  // =====================================================
  socket.on('getTeamState', (gameId: string, teamId: string, callback) => {
    try {
      const teamState = gameRepository.getTeam(gameId, teamId);
      
      if (!teamState) {
        callback({ error: 'Team not found' });
        return;
      }
      
      const opportunities = gameRepository.getOpportunities(gameId);
      const activeEvents = gameRepository.getActiveEvents(gameId);
      
      callback({ 
        teamState,
        opportunities,
        activeEvents,
      });
    } catch (error) {
      console.error('Error getting team state:', error);
      callback({ error: 'Failed to get team state' });
    }
  });

  // =====================================================
  // SUBMIT INPUTS (Team)
  // =====================================================
  socket.on('submitInputs', (gameId: string, teamId: string, inputs: TeamInputs, callback) => {
    try {
      const team = gameRepository.getTeam(gameId, teamId);
      
      if (!team) {
        if (callback) callback({ error: 'Team not found' });
        return;
      }
      
      if (team.submittedThisQuarter) {
        if (callback) callback({ error: 'Already submitted this quarter' });
        return;
      }
      
      // Update team with inputs
      gameRepository.updateTeam(gameId, teamId, {
        currentInputs: inputs,
        submittedThisQuarter: true,
      });
      
      console.log(`📤 Team ${team.companyName} submitted inputs for Q${team.quarter}`);
      
      // Notify facilitator
      io.to(`${gameId}-facilitator`).emit('inputsSubmitted', { teamId, companyName: team.companyName });
      
      // Check if all teams have submitted
      const allSubmitted = gameRepository.checkAllTeamsSubmitted(gameId);
      if (allSubmitted) {
        io.to(`${gameId}-facilitator`).emit('allTeamsSubmitted');
        console.log(`✅ All teams submitted in game ${gameId}`);
      }
      
      if (callback) callback({ success: true });
    } catch (error) {
      console.error('Error submitting inputs:', error);
      if (callback) callback({ error: 'Failed to submit inputs' });
    }
  });

  // =====================================================
  // PROCESS QUARTER (Facilitator)
  // =====================================================
  socket.on('processQuarter', (gameId: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      if (!game) {
        if (callback) callback({ error: 'Game not found' });
        return;
      }
      
      const teams = gameRepository.getAllTeams(gameId);
      const opportunities = gameRepository.getOpportunities(gameId);
      const activeEvents = gameRepository.getActiveEvents(gameId);
      const random = new SeededRandom(game.config.randomSeed + game.currentQuarter);
      
      console.log(`⚙️ Processing Q${game.currentQuarter} for game ${gameId}`);
      
      // Process each team
      teams.forEach(team => {
        if (team.isBankrupt) return;
        
        const updatedTeam = processQuarter(
          team,
          team.currentInputs,
          teams,
          opportunities,
          activeEvents,
          game.config.level,
          random
        );
        
        gameRepository.updateTeam(gameId, team.teamId, updatedTeam);
        
        // Generate notifications
        const notifications = generateNotifications(updatedTeam, activeEvents);
        
        // Send results to team
        io.to(`${gameId}-${team.teamId}`).emit('resultsReady', {
          teamState: updatedTeam,
          notifications,
        });
      });

      // Generate debrief prompts for facilitator
      const updatedTeams = gameRepository.getAllTeams(gameId);
      const gameStateForDebrief = {
        config: game.config,
        currentQuarter: game.currentQuarter,
        teams: new Map(updatedTeams.map(t => [t.teamId, t])),
        activeEvents,
        opportunities,
        allTeamsSubmitted: game.allTeamsSubmitted,
        gameStarted: game.gameStarted,
        gameEnded: game.gameEnded,
      };
      const debriefPrompts = generateQuarterlyPrompts(gameStateForDebrief, game.currentQuarter);
      io.to(`${gameId}-facilitator`).emit('debrief_prompts', debriefPrompts);
      console.log(`📋 Debrief prompts sent for Q${game.currentQuarter}`);
      
      // Advance quarter
      const newQuarter = game.currentQuarter + 1;
      
      // Check if game should end
      if (newQuarter > game.config.maxQuarters) {
        endGame(gameId);
        if (callback) callback({ success: true, gameEnded: true });
        return;
      }
      
      // Generate new opportunities and events for next quarter
      const newRandom = new SeededRandom(game.config.randomSeed + newQuarter);
      const newOpportunities = generateOpportunities(newQuarter, game.config.level, newRandom);
      const newEvents = processRandomEvents(newQuarter, game.config, activeEvents, newRandom);
      
      gameRepository.setOpportunities(gameId, newOpportunities);
      gameRepository.setActiveEvents(gameId, newEvents);
      gameRepository.resetTeamsForNewQuarter(gameId);
      gameRepository.updateGame(gameId, { currentQuarter: newQuarter });
      
      // Notify all clients about new quarter
      const marketBrief = generateMarketBrief(game, newQuarter);
      io.to(gameId).emit('quarterStarted', {
        quarter: newQuarter,
        brief: marketBrief,
        events: newEvents,
        opportunities: newOpportunities,
      });
      
      console.log(`📅 Quarter ${newQuarter} started in game ${gameId}`);
      
      if (callback) callback({ success: true, newQuarter });
    } catch (error) {
      console.error('Error processing quarter:', error);
      if (callback) callback({ error: 'Failed to process quarter' });
    }
  });

  // =====================================================
  // END GAME (Facilitator)
  // =====================================================
  socket.on('endGame', (gameId: string, callback) => {
    try {
      endGame(gameId);
      if (callback) callback({ success: true });
    } catch (error) {
      console.error('Error ending game:', error);
      if (callback) callback({ error: 'Failed to end game' });
    }
  });

  // =====================================================
  // FORCE REFRESH ALL TEAMS
  // =====================================================
  socket.on('forceRefreshAllTeams', (gameId: string) => {
    console.log(`🔄 Force refresh triggered for game ${gameId}`);
    io.to(gameId).emit('forceRefresh');
  });

  // =====================================================
  // RESET TEAM SUBMISSION
  // =====================================================
  socket.on('resetTeamSubmission', (gameId: string, teamId: string, callback) => {
    try {
      const team = gameRepository.getTeam(gameId, teamId);
      if (!team) {
        callback({ error: 'Team not found' });
        return;
      }
      
      gameRepository.updateTeam(gameId, teamId, {
        submittedThisQuarter: false,
        currentInputs: getDefaultInputs(),
      });
      
      // Notify the team
      io.to(`${gameId}-${teamId}`).emit('submissionReset');
      
      console.log(`🔄 Reset submission for ${team.companyName} in game ${gameId}`);
      callback({ success: true });
    } catch (error) {
      console.error('Error resetting submission:', error);
      callback({ error: 'Failed to reset submission' });
    }
  });

  // =====================================================
  // FORCE ADVANCE QUARTER
  // =====================================================
  socket.on('forceAdvanceQuarter', (gameId: string, callback) => {
    try {
      const game = gameRepository.getGame(gameId);
      if (!game) {
        callback({ error: 'Game not found' });
        return;
      }
      
      // Auto-submit default inputs for teams that haven't submitted
      const teams = gameRepository.getAllTeams(gameId);
      teams.forEach(team => {
        if (!team.submittedThisQuarter && !team.isBankrupt) {
          gameRepository.updateTeam(gameId, team.teamId, {
            submittedThisQuarter: true,
            currentInputs: team.currentInputs || getDefaultInputs(),
          });
        }
      });
      
      // Now process the quarter
      socket.emit('processQuarter', gameId, callback);
    } catch (error) {
      console.error('Error force advancing:', error);
      callback({ error: 'Failed to force advance' });
    }
  });

  // =====================================================
  // EXPORT/IMPORT GAME
  // =====================================================
  socket.on('exportGame', (gameId: string, callback) => {
    try {
      const exportData = gameRepository.exportGame(gameId);
      if (!exportData) {
        callback({ error: 'Game not found' });
        return;
      }
      callback({ success: true, data: exportData });
    } catch (error) {
      console.error('Error exporting game:', error);
      callback({ error: 'Failed to export game' });
    }
  });

  socket.on('importGame', (gameId: string, data: any, callback) => {
    try {
      const success = gameRepository.importGame(gameId, data);
      if (success) {
        io.to(gameId).emit('gameRestored');
        callback({ success: true });
      } else {
        callback({ error: 'Failed to import game data' });
      }
    } catch (error) {
      console.error('Error importing game:', error);
      callback({ error: 'Failed to import game' });
    }
  });

  // =====================================================
  // TEAM REPORTS
  // =====================================================
  socket.on('generateTeamReport', (gameId: string, teamId: string, callback) => {
    try {
      const teams = gameRepository.getAllTeams(gameId);
      const team = teams.find(t => t.teamId === teamId);
      
      if (!team) {
        callback({ error: 'Team not found' });
        return;
      }
      
      // Calculate rank
      const sortedTeams = [...teams].sort((a, b) => 
        (b.cumulativeProfit || 0) - (a.cumulativeProfit || 0)
      );
      const rank = sortedTeams.findIndex(t => t.teamId === teamId) + 1;
      
      const report = generateTeamReport(team, teams, rank);
      callback({ success: true, report });
    } catch (error) {
      console.error('Error generating team report:', error);
      callback({ error: 'Failed to generate report' });
    }
  });

  socket.on('generateAllReports', (gameId: string, callback) => {
    try {
      const teams = gameRepository.getAllTeams(gameId);
      
      if (teams.length === 0) {
        callback({ error: 'No teams found' });
        return;
      }
      
      const reports = generateAllTeamReports(teams);
      callback({ success: true, reports });
    } catch (error) {
      console.error('Error generating all reports:', error);
      callback({ error: 'Failed to generate reports' });
    }
  });

  // =====================================================
  // SAVED REPORTS ACCESS
  // =====================================================
  socket.on('getSavedReports', (gameId: string, callback) => {
    try {
      const savedReports = reportsRepository.getReports(gameId);
      
      if (!savedReports) {
        callback({ error: 'No saved reports found for this game' });
        return;
      }
      
      callback({ success: true, data: savedReports });
    } catch (error) {
      console.error('Error getting saved reports:', error);
      callback({ error: 'Failed to get saved reports' });
    }
  });

  socket.on('getSavedTeamReport', (gameId: string, teamId: string, callback) => {
    try {
      const report = reportsRepository.getTeamReport(gameId, teamId);
      
      if (!report) {
        callback({ error: 'Report not found' });
        return;
      }
      
      callback({ success: true, report });
    } catch (error) {
      console.error('Error getting saved team report:', error);
      callback({ error: 'Failed to get report' });
    }
  });

  socket.on('listSavedReports', (callback) => {
    try {
      const list = reportsRepository.listReports();
      callback({ success: true, reports: list });
    } catch (error) {
      console.error('Error listing reports:', error);
      callback({ error: 'Failed to list reports' });
    }
  });

  // =====================================================
  // GET CONNECTION STATUS
  // =====================================================
  socket.on('getConnectionStatus', (gameId: string, callback) => {
    try {
      const status = getGameConnectionStatus(gameId);
      callback({ success: true, connectionStatus: status });
    } catch (error) {
      console.error('Error getting connection status:', error);
      callback({ error: 'Failed to get connection status' });
    }
  });

  // =====================================================
  // HEARTBEAT FROM TEAM
  // =====================================================
  socket.on('heartbeat', (sessionToken: string) => {
    const session = getSessionByToken(sessionToken);
    if (session) {
      session.lastSeen = Date.now();
      session.isConnected = true;
    }
  });

  // =====================================================
  // DISCONNECT
  // =====================================================
  socket.on('disconnect', (reason) => {
    console.log(`❌ Client disconnected: ${socket.id} (${reason})`);
    
    const session = getSessionBySocketId(socket.id);
    if (session) {
      markSessionDisconnected(socket.id);
      
      // Notify facilitator
      io.to(`${session.gameId}-facilitator`).emit('teamDisconnected', {
        teamId: session.teamId,
        companyName: session.companyName,
        connectionStatus: getGameConnectionStatus(session.gameId),
      });
      
      console.log(`📴 Team ${session.companyName} disconnected from game ${session.gameId}`);
    }
  });
});

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function endGame(gameId: string): void {
  const game = gameRepository.getGame(gameId);
  if (!game) return;

  const allTeams = gameRepository.getAllTeams(gameId);
  const leaderboard = getLeaderboard(allTeams);
  const winnerId = leaderboard.length > 0 ? leaderboard[0].teamId : '';
  
  gameRepository.updateGame(gameId, {
    gameEnded: true,
    winner: winnerId,
  });

  const winnerName = allTeams.find(t => t.teamId === winnerId)?.companyName || 'Unknown';
  console.log(`🏆 Game ended: ${gameId}. Winner: ${winnerName}`);

  // Generate final debrief prompts
  const opportunities = gameRepository.getOpportunities(gameId);
  const activeEvents = gameRepository.getActiveEvents(gameId);
  const gameStateForDebrief = {
    config: game.config,
    currentQuarter: game.currentQuarter,
    teams: new Map(allTeams.map(t => [t.teamId, t])),
    activeEvents,
    opportunities,
    allTeamsSubmitted: game.allTeamsSubmitted,
    gameStarted: game.gameStarted,
    gameEnded: true,
  };
  const finalDebrief = generateFacilitatorPrompts(gameStateForDebrief);
  io.to(`${gameId}-facilitator`).emit('final_debrief', finalDebrief);
  console.log(`📋 Final debrief prompts sent for game ${gameId}`);
  
  // Auto-generate and save reports
  try {
    const reports = generateAllTeamReports(allTeams);
    const gameName = game.config?.gameName || `Game ${gameId}`;
    reportsRepository.saveReports(gameId, gameName, winnerName, reports);
    console.log(`📊 Reports saved for game ${gameId}`);
  } catch (error) {
    console.error(`Error saving reports for game ${gameId}:`, error);
  }
  
  io.to(gameId).emit('gameEnded', leaderboard);
}

function generateMarketBrief(game: any, quarter: number): string {
  let brief = `**Quarter ${quarter} Market Brief**\n\n`;
  brief += `The agency landscape continues to evolve.\n\n`;
  
  if (quarter === 2) {
    brief += `💡 **Tip**: Consider investing in tools and training to improve your win rates.\n\n`;
  }
  
  if (quarter === 3 || quarter === 4) {
    brief += `📈 **Growth Phase**: Now is a good time to expand your team and market presence.\n\n`;
  }
  
  if (quarter >= 5) {
    brief += `⚠️ **Late Game**: Focus on profitability and protecting your reputation.\n\n`;
  }
  
  if (quarter === 7) {
    brief += `🏁 **Final Stretch**: Last chance to make strategic moves!\n\n`;
  }
  
  return brief;
}

// =============================================================================
// HEALTH CHECK
// =============================================================================

app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    games: gameRepository.getGameCount(),
    sessions: teamSessions.size,
  });
});

// =============================================================================
// REPORTS API
// =============================================================================

// List all available reports
app.get('/api/reports', (req, res) => {
  try {
    const list = reportsRepository.listReports();
    res.json({ success: true, reports: list });
  } catch (error) {
    res.status(500).json({ error: 'Failed to list reports' });
  }
});

// Get all reports for a game
app.get('/api/reports/:gameId', (req, res) => {
  try {
    const { gameId } = req.params;
    
    // First try saved reports
    const savedReports = reportsRepository.getReports(gameId);
    if (savedReports) {
      return res.json({ success: true, ...savedReports });
    }
    
    // Otherwise generate from live game data
    const game = gameRepository.getGame(gameId);
    if (!game) {
      return res.status(404).json({ success: false, error: 'Game not found' });
    }
    
    const allTeams = gameRepository.getAllTeams(gameId);
    if (allTeams.length === 0) {
      return res.status(404).json({ success: false, error: 'No teams found' });
    }
    
    const reports = generateAllTeamReports(allTeams);
    const leaderboard = getLeaderboard(allTeams);
    const winner = leaderboard.length > 0 
      ? allTeams.find(t => t.teamId === leaderboard[0].teamId)?.companyName || '' 
      : '';
    
    return res.json({
      success: true,
      gameId,
      gameName: game.config?.gameName || `Game ${gameId}`,
      endedAt: new Date().toISOString(),
      totalTeams: reports.length,
      winner,
      reports,
    });
  } catch (error) {
    console.error('Error getting reports:', error);
    res.status(500).json({ error: 'Failed to get reports' });
  }
});

// Get single team report
app.get('/api/reports/:gameId/:teamId', (req, res) => {
  try {
    const { gameId, teamId } = req.params;
    
    // First try saved
    const savedReport = reportsRepository.getTeamReport(gameId, teamId);
    if (savedReport) {
      return res.json({ success: true, report: savedReport });
    }
    
    // Otherwise generate from live game data
    const allTeams = gameRepository.getAllTeams(gameId);
    if (allTeams.length === 0) {
      return res.status(404).json({ success: false, error: 'Game not found' });
    }
    
    const reports = generateAllTeamReports(allTeams);
    const report = reports.find(r => r.teamId === teamId);
    
    if (!report) {
      return res.status(404).json({ success: false, error: 'Team not found' });
    }
    
    return res.json({ success: true, report });
  } catch (error) {
    console.error('Error getting team report:', error);
    res.status(500).json({ error: 'Failed to get report' });
  }
});

// =============================================================================
// START SERVER
// =============================================================================

server.listen(PORT, () => {
  console.log(`🚀 Pitch Perfect server running on port ${PORT}`);
});
