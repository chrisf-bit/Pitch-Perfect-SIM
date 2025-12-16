// Shared type definitions for Market Masters game

export type GameLevel = 1 | 2 | 3;
export type ServiceLineType = 'brand' | 'digital' | 'social' | 'content';
export type ClientType = 'enterprise' | 'midmarket' | 'startup' | 'nonprofit';
export type EventType = 'talentPoaching' | 'viralTrend' | 'budgetCuts' | 'aiTools' | 'industryAward' | 'keyDeparture' | 'referralSurge';

export interface GameConfig {
  gameId: string;
  gameName?: string;
  level: GameLevel;
  numberOfTeams: number;
  maxQuarters?: number;
  randomSeed: number;
  events: {
    laborStrike: { enabled: boolean; probability: number };
    materialPriceIncrease: { enabled: boolean; probability: number };
    demandSpike: { enabled: boolean; probability: number };
  };
}

export interface PitchInput {
  opportunityId: string;
  clientName: string;
  clientType: ClientType;
  serviceLine: ServiceLineType;
  budget: number;
  discount: number;  // 0-30%
  complexity: 'low' | 'medium' | 'high';
  deadline: 'standard' | 'urgent';
}

export interface ClientOpportunity {
  id: string;
  clientName: string;
  clientType: ClientType;
  serviceLine: ServiceLineType;
  serviceIcon: string;
  clientIcon: string;
  budget: number;
  complexity: 'low' | 'medium' | 'high';
  deadline: 'standard' | 'urgent';
}

export interface TeamInputs {
  pitches: PitchInput[];
  qualityLevel: 'economy' | 'standard' | 'premium';
  freelancerBudget: number;         // $0-100k
  toolsInvestment: number;          // $0-50k
  trainingInvestment: number;       // $0-40k
  marketingSpend: number;           // $0-60k (business development)
  wellbeingInvestment: number;      // $0-50k
  hiringDecision: 'none' | 'hire' | 'layoff';
  hireCount: number;
  layoffCount: number;
  processImprovement: boolean;
}

export interface QuarterlyResults {
  quarter: number;
  revenue: number;
  costs: number;
  profit: number;
  clientsWon: number;
  clientsLost: number;
  hoursDelivered: number;
  utilizationRate: number;
}

export interface AgencyMetrics {
  quarter: number;
  cash: number;
  reputation: number;       // 0-100
  staff: number;
  burnout: number;          // 0-100
  techLevel: number;        // 1-5
  trainingLevel: number;    // 1-5
  processLevel: number;     // 1-5
  marketPresence: number;   // 0-100
  activeClients: number;
}

export interface GameEvent {
  id?: number;  // ← Made optional
  quarter: number;
  type: EventType;
  description?: string;  // ← Made optional
  impact: string | number;
  affectedTeams?: string[];
  active: boolean;
  duration: number;
}

export interface Notification {
  id: string;
  quarter: number;
  type: 'success' | 'warning' | 'info' | 'error' | 'event';
  title: string;
  message: string;
  timestamp?: number;
}

export interface TeamState {
  teamId: string;
  companyName: string;      // "Agency Name"
  quarter: number;
  level: GameLevel;

  // Core metrics
  cash: number;
  reputation: number;
  staff: number;
  burnout: number;
  
  // Capabilities
  techLevel: number;
  trainingLevel: number;
  processLevel: number;
  marketPresence: number;
  
  // Business
  clients: WonClient[];
  quarterlyResults: QuarterlyResults[];
  agencyMetrics: AgencyMetrics[];
  
  // Inputs
  currentInputs: TeamInputs;
  previousInputs: TeamInputs[];
  
  // Status
  submittedThisQuarter: boolean;
  cumulativeProfit: number;
  cumulativeRevenue: number;
}

export interface WonClient {
  opportunityId: string;
  clientName: string;
  clientType: ClientType;
  serviceLine: ServiceLineType;
  budget: number;
  discount: number;
  revenue: number;          // budget * (1 - discount)
  wonInQuarter: number;
}

export interface LeaderboardEntry {
  teamId: string;
  companyName: string;
  cumulativeProfit: number;
  marketShare: number;
  overallGrowth: number;
  cashOnHand: number;
  totalScore: number;
}

export interface GameState {
  gameId?: string;
  level?: GameLevel;
  numberOfTeams?: number;
  currentQuarter: number;
  teams: Map<string, TeamState>;
  events?: GameEvent[];
  marketBrief?: string;
  seed?: string;
  isComplete?: boolean;
  config: GameConfig;
  activeEvents: GameEvent[];
  gameEnded?: boolean;
  gameStarted?: boolean;
  winner?: LeaderboardEntry | string;
  marketDemand?: any;
  allTeamsSubmitted?: boolean;
}

// Socket.io event types
export interface ServerToClientEvents {
  gameCreated: (gameId: string) => void;
  teamJoined: (team: TeamState | { teamId: string; companyName: string }) => void;
  quarterAdvanced: (quarter: number, marketBrief: string) => void;
  gameStateUpdated: (teams: TeamState[]) => void;
  teamUpdated: (updatedTeam: TeamState, newNotifications?: Notification[]) => void;
  gameComplete: (leaderboard: LeaderboardEntry[]) => void;
  allTeamsSubmitted: () => void;
  inputsSubmitted: (teamId?: string) => void;  // ← Add optional teamId parameter
  quarterStarted: (quarter: number, brief?: string, events?: GameEvent[]) => void;
  resultsReady: (results: any, notifications?: Notification[]) => void;
  gameEnded: (leaderboard: LeaderboardEntry[]) => void;
  gameRestored: () => void;
  forceRefresh: () => void;
  error: (message: string) => void;
}

export interface ClientToServerEvents {
  createGame: (config: Omit<GameConfig, 'gameId' | 'randomSeed' | 'events'>, callback: (gameId: string) => void) => void;
  joinGame: (gameId: string, companyName: string, callback: (teamState: TeamState) => void) => void;
  submitInputs: (gameId: string, teamId: string, inputs: TeamInputs) => void;
  startQuarter: (gameId: string) => void;
  endGame: (gameId: string) => void;
  getGameState: (gameId: string, callback: (game: any) => void) => void;
  getTeamState: (gameId: string, teamId: string, callback: (team: TeamState) => void) => void;
  exportGame: (gameId: string, callback: (data: any) => void) => void;
  importGame: (gameId: string, gameData: any, callback: (result: { success: boolean; error?: string }) => void) => void;
  forceRefreshAllTeams: (gameId: string) => void;
  resetTeamSubmission: (gameId: string, teamId: string, callback: (result: { success: boolean; error?: string }) => void) => void;  // ← ADD THIS
  forceAdvanceQuarter: (gameId: string, callback: (result: { success: boolean; error?: string }) => void) => void;  // ← ADD THIS
  ping: (callback: () => void) => void; 
  reconnectTeam: (gameId: string, teamId: string) => void;
  reconnectFacilitator: (gameId: string) => void;
}
