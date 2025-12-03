// server/src/repository/GameRepository.ts
// In-memory storage with DB-ready interface

import { GameState, GameConfig, TeamState } from '../types';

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
      marketDemand: {
        total: 0,
        mountain: 0,
        eAssist: 0,
        carbon: 0,
        electric: 0,
      },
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

    return teams.every(team => team.submittedThisQuarter);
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
}

// Singleton instance
export const gameRepository = new GameRepository();