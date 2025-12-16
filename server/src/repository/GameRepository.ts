// server/src/repository/GameRepository.ts
// In-memory storage with DB-ready interface for Pitch Perfect

import { GameState, GameConfig, TeamState, ClientOpportunity, GameEvent } from '../types';

/**
 * Repository pattern for game state management
 * Currently in-memory, but structured for easy DB migration
 */
export class GameRepository {
  private games: Map<string, GameState> = new Map();

  /**
   * Create a new game session
   */
  createGame(config: GameConfig): GameState {
    const gameState: GameState = {
      config,
      currentQuarter: 1,
      teams: new Map(),
      activeEvents: [],
      opportunities: [],
      allTeamsSubmitted: false,
      gameStarted: false,
      gameEnded: false,
    };

    this.games.set(config.gameId, gameState);
    return gameState;
  }

  /**
   * Get game by ID
   */
  getGame(gameId: string): GameState | undefined {
    return this.games.get(gameId);
  }

  /**
   * Update game state
   */
  updateGame(gameId: string, updates: Partial<GameState>): void {
    const game = this.games.get(gameId);
    if (game) {
      Object.assign(game, updates);
    }
  }

  /**
   * Replace entire game state (for restore from backup)
   */
  replaceGame(gameId: string, game: GameState): void {
    // Ensure teams is a Map (it may be serialized as object/array)
    if (game.teams && !(game.teams instanceof Map)) {
      const teamsMap = new Map<string, TeamState>();
      if (Array.isArray(game.teams)) {
        game.teams.forEach((team: TeamState) => {
          teamsMap.set(team.teamId, team);
        });
      } else {
        Object.entries(game.teams).forEach(([id, team]) => {
          teamsMap.set(id, team as TeamState);
        });
      }
      game.teams = teamsMap;
    }
    this.games.set(gameId, game);
  }

  /**
   * Add team to game
   */
  addTeam(gameId: string, team: TeamState): void {
    const game = this.games.get(gameId);
    if (game) {
      game.teams.set(team.teamId, team);
    }
  }

  /**
   * Update team state
   */
  updateTeam(gameId: string, teamId: string, updates: Partial<TeamState>): void {
    const game = this.games.get(gameId);
    if (game) {
      const team = game.teams.get(teamId);
      if (team) {
        Object.assign(team, updates);
        game.teams.set(teamId, team);
      }
    }
  }

  /**
   * Get team from game
   */
  getTeam(gameId: string, teamId: string): TeamState | undefined {
    const game = this.games.get(gameId);
    return game?.teams.get(teamId);
  }

  /**
   * Get all teams in game
   */
  getAllTeams(gameId: string): TeamState[] {
    const game = this.games.get(gameId);
    return game ? Array.from(game.teams.values()) : [];
  }

  /**
   * Check if all teams have submitted for current quarter
   */
  checkAllTeamsSubmitted(gameId: string): boolean {
    const game = this.games.get(gameId);
    if (!game) return false;

    const teams = Array.from(game.teams.values());
    if (teams.length === 0) return false;

    // Bankrupt teams are considered "submitted"
    return teams.every(team => team.submittedThisQuarter || team.isBankrupt);
  }

  /**
   * Set opportunities for current quarter
   */
  setOpportunities(gameId: string, opportunities: ClientOpportunity[]): void {
    const game = this.games.get(gameId);
    if (game) {
      game.opportunities = opportunities;
    }
  }

  /**
   * Get opportunities for current quarter
   */
  getOpportunities(gameId: string): ClientOpportunity[] {
    const game = this.games.get(gameId);
    return game?.opportunities || [];
  }

  /**
   * Set active events
   */
  setActiveEvents(gameId: string, events: GameEvent[]): void {
    const game = this.games.get(gameId);
    if (game) {
      game.activeEvents = events;
    }
  }

  /**
   * Get active events
   */
  getActiveEvents(gameId: string): GameEvent[] {
    const game = this.games.get(gameId);
    return game?.activeEvents || [];
  }

  /**
   * Reset all teams for new quarter
   */
  resetTeamsForNewQuarter(gameId: string): void {
    const game = this.games.get(gameId);
    if (!game) return;

    game.teams.forEach((team, teamId) => {
      if (!team.isBankrupt) {
        team.submittedThisQuarter = false;
        // Reset current inputs to defaults
        team.currentInputs = {
          pitches: [],
          qualityLevel: 'standard',
          freelancerBudget: 0,
          toolsInvestment: 0,
          trainingInvestment: 0,
          marketingSpend: 0,
          wellbeingInvestment: 0,
          hiringDecision: 'none',
          hireCount: 1,
          layoffCount: 1,
          processImprovement: false,
        };
        game.teams.set(teamId, team);
      }
    });

    game.allTeamsSubmitted = false;
  }

  /**
   * Get leaderboard sorted by cumulative profit
   */
  getLeaderboard(gameId: string): TeamState[] {
    const teams = this.getAllTeams(gameId);
    return teams.sort((a, b) => b.cumulativeProfit - a.cumulativeProfit);
  }

  /**
   * Delete game (for cleanup)
   */
  deleteGame(gameId: string): void {
    this.games.delete(gameId);
  }

  /**
   * List all active games
   */
  listGames(): GameConfig[] {
    return Array.from(this.games.values()).map(game => game.config);
  }

  /**
   * Get game count (for stats)
   */
  getGameCount(): number {
    return this.games.size;
  }

  /**
   * Export game state for backup (serializable)
   */
  exportGame(gameId: string): object | null {
    const game = this.games.get(gameId);
    if (!game) return null;

    return {
      ...game,
      teams: Array.from(game.teams.values()),
      exportedAt: new Date().toISOString(),
    };
  }

  /**
   * Import game state from backup
   */
  importGame(gameId: string, data: any): boolean {
    try {
      const teamsMap = new Map<string, TeamState>();
      
      if (Array.isArray(data.teams)) {
        data.teams.forEach((team: TeamState) => {
          teamsMap.set(team.teamId, team);
        });
      }

      const gameState: GameState = {
        config: data.config,
        currentQuarter: data.currentQuarter,
        teams: teamsMap,
        activeEvents: data.activeEvents || [],
        opportunities: data.opportunities || [],
        allTeamsSubmitted: data.allTeamsSubmitted || false,
        gameStarted: data.gameStarted || false,
        gameEnded: data.gameEnded || false,
      };

      this.games.set(gameId, gameState);
      return true;
    } catch (error) {
      console.error('Failed to import game:', error);
      return false;
    }
  }
}

// Singleton instance
export const gameRepository = new GameRepository();