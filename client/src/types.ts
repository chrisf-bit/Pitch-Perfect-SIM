// client/src/types.ts
// Shared type definitions for Pitch Perfect agency simulation

// =============================================================================
// CORE ENUMS & LITERALS
// =============================================================================

export type GameLevel = 1 | 2 | 3;

export type ServiceLineType = 'brand' | 'digital' | 'social' | 'content';

export type ClientType = 'enterprise' | 'midmarket' | 'startup' | 'nonprofit';

export type EventType = 
  | 'talentPoaching' 
  | 'viralTrend' 
  | 'budgetCuts' 
  | 'aiTools' 
  | 'industryAward' 
  | 'keyDeparture' 
  | 'referralSurge';

export type QualityLevel = 'economy' | 'standard' | 'premium';

export type HiringDecision = 'none' | 'hire' | 'layoff';

export type Complexity = 'low' | 'medium' | 'high';

export type Deadline = 'standard' | 'urgent';

// =============================================================================
// GAME CONFIGURATION
// =============================================================================

export interface GameConfig {
  gameId: string;
  gameName?: string;
  level: GameLevel;
  numberOfTeams: number;
  maxQuarters?: number;
  randomSeed: number;
  events: {
    talentPoaching: { enabled: boolean; probability: number };
    viralTrend: { enabled: boolean; probability: number };
    budgetCuts: { enabled: boolean; probability: number };
    aiTools: { enabled: boolean; probability: number };
    industryAward: { enabled: boolean; probability: number };
    keyDeparture: { enabled: boolean; probability: number };
    referralSurge: { enabled: boolean; probability: number };
  };
}

// =============================================================================
// CLIENT OPPORTUNITIES
// =============================================================================

export interface ClientOpportunity {
  id: string;
  clientName: string;
  clientType: ClientType;
  serviceLine: ServiceLineType;
  serviceIcon: string;
  clientIcon: string;
  budget: number;
  complexity: Complexity;
  deadline: Deadline;
}

// =============================================================================
// PITCH & CLIENT INPUTS
// =============================================================================

export interface PitchInput {
  opportunityId: string;
  clientName: string;
  clientType: ClientType;
  serviceLine: ServiceLineType;
  budget: number;
  discount: number;  // 0-30%
  complexity: Complexity;
  deadline: Deadline;
}

export interface WonClient {
  opportunityId: string;
  clientName: string;
  clientType: ClientType;
  serviceLine: ServiceLineType;
  budget: number;
  discount: number;
  revenue: number;          // budget * (1 - discount/100)
  complexity: Complexity;
  deadline: Deadline;
  wonInQuarter: number;
}

// =============================================================================
// TEAM INPUTS (DECISIONS)
// =============================================================================

export interface TeamInputs {
  // Client acquisition
  pitches: PitchInput[];
  
  // Campaign delivery
  qualityLevel: QualityLevel;
  freelancerBudget: number;         // $0-100,000
  
  // Talent & resourcing
  hiringDecision: HiringDecision;
  hireCount: number;                // 1-3
  layoffCount: number;              // 1-3
  wellbeingInvestment: number;      // $0-50,000
  
  // Investments
  toolsInvestment: number;          // $0-50,000
  trainingInvestment: number;       // $0-40,000
  marketingSpend: number;           // $0-60,000 (business development)
  processImprovement: boolean;      // One-time initiative
}

// =============================================================================
// QUARTERLY RESULTS
// =============================================================================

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

// =============================================================================
// AGENCY METRICS (REPLACES BALANCE SHEET)
// =============================================================================

export interface AgencyMetrics {
  quarter: number;
  cash: number;
  reputation: number;       // 0-100
  staff: number;            // 3-20
  burnout: number;          // 0-100
  techLevel: number;        // 1-5
  trainingLevel: number;    // 1-5
  processLevel: number;     // 1-5
  marketPresence: number;   // 0-100
  activeClients: number;
}

// =============================================================================
// GAME EVENTS
// =============================================================================

export interface GameEvent {
  id?: number;
  quarter: number;
  type: EventType;
  name?: string;
  description?: string;
  impact: string | number;
  affectedTeams?: string[];
  active: boolean;
  duration: number;
}

// =============================================================================
// NOTIFICATIONS
// =============================================================================

export interface Notification {
  id: string;
  quarter: number;
  type: 'success' | 'warning' | 'info' | 'error' | 'event';
  title: string;
  message: string;
  timestamp?: number;
}

// =============================================================================
// TEAM STATE
// =============================================================================

export interface TeamState {
  teamId: string;
  companyName: string;      // Agency name
  quarter: number;
  level: GameLevel;
  
  // Core metrics (denormalized for easy access)
  cash: number;
  reputation: number;
  staff: number;
  burnout: number;
  
  // Capability levels
  techLevel: number;
  trainingLevel: number;
  processLevel: number;
  marketPresence: number;
  
  // Business data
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
  
  // Bankruptcy
  isBankrupt?: boolean;
  bankruptQuarter?: number;
}

// =============================================================================
// LEADERBOARD
// =============================================================================

export interface LeaderboardEntry {
  rank: number;
  teamId: string;
  companyName: string;
  cumulativeProfit: number;
  reputation: number;
  clients: number;
  cash: number;
  burnout: number;
  totalScore: number;
}

// =============================================================================
// GAME STATE
// =============================================================================

export interface GameState {
  gameId?: string;
  level?: GameLevel;
  numberOfTeams?: number;
  currentQuarter: number;
  teams: Map<string, TeamState>;
  opportunities?: ClientOpportunity[];
  events?: GameEvent[];
  marketBrief?: string;
  seed?: string;
  isComplete?: boolean;
  config: GameConfig;
  activeEvents: GameEvent[];
  gameEnded?: boolean;
  gameStarted?: boolean;
  winner?: LeaderboardEntry | string;
  allTeamsSubmitted?: boolean;
}

// =============================================================================
// SOCKET.IO EVENTS
// =============================================================================

export interface ServerToClientEvents {
  gameCreated: (gameId: string) => void;
  teamJoined: (team: TeamState | { teamId: string; companyName: string }) => void;
  quarterAdvanced: (quarter: number, marketBrief: string) => void;
  gameStateUpdated: (teams: TeamState[]) => void;
  teamUpdated: (updatedTeam: TeamState, newNotifications?: Notification[]) => void;
  gameComplete: (leaderboard: LeaderboardEntry[]) => void;
  allTeamsSubmitted: () => void;
  inputsSubmitted: (teamId?: string) => void;
  quarterStarted: (quarter: number, brief?: string, events?: GameEvent[], opportunities?: ClientOpportunity[]) => void;
  opportunitiesGenerated: (opportunities: ClientOpportunity[]) => void;
  resultsReady: (results: QuarterlyResults, notifications?: Notification[]) => void;
  gameEnded: (leaderboard: LeaderboardEntry[]) => void;
  gameRestored: () => void;
  forceRefresh: () => void;
  error: (message: string) => void;
}

export interface ClientToServerEvents {
  createGame: (
    config: { level: GameLevel; numberOfTeams: number; companyName: string }, 
    callback: (response: { success: boolean; gameId?: string; teamId?: string; error?: string } | string) => void
  ) => void;
  joinGame: (
    gameId: string, 
    companyName: string, 
    callback: (response: { success: boolean; teamState?: TeamState; error?: string } | TeamState | { teamId: string; companyName: string }) => void
  ) => void;
  submitInputs: (gameId: string, teamId: string, inputs: TeamInputs) => void;
  advanceQuarter: (gameId: string) => void;
  startQuarter: (gameId: string) => void;
  endGame: (gameId: string) => void;
  getGameState: (gameId: string, callback: (gameState: GameState) => void) => void;
  getOpportunities: (gameId: string, callback: (opportunities: ClientOpportunity[]) => void) => void;
  requestGameState: (gameId: string, callback: (gameState: { teams: TeamState[] }) => void) => void;
  reconnectTeam: (gameId: string, teamId: string) => void;
  reconnectFacilitator: (gameId: string) => void;
  resetTeamSubmission: (
    gameId: string, 
    teamId: string, 
    callback: (result: { success: boolean; error?: string }) => void
  ) => void;
  forceAdvanceQuarter: (
    gameId: string, 
    callback: (result: { success: boolean; error?: string }) => void
  ) => void;
  forceRefreshAllTeams: (gameId: string) => void;
  exportGame: (gameId: string, callback: (data: GameState) => void) => void;
  importGame: (
    gameId: string, 
    gameData: GameState, 
    callback: (result: { success: boolean; error?: string }) => void
  ) => void;
  ping: (callback: () => void) => void;
}

// =============================================================================
// HELPER CONSTANTS (for UI)
// =============================================================================

export const SERVICE_LINE_INFO: Record<ServiceLineType, { name: string; icon: string; description: string }> = {
  brand: { 
    name: 'Brand Strategy', 
    icon: '🎯', 
    description: 'Brand positioning, identity, and strategic planning' 
  },
  digital: { 
    name: 'Digital Marketing', 
    icon: '📱', 
    description: 'Digital campaigns, SEO, paid media, and analytics' 
  },
  social: { 
    name: 'Social Media', 
    icon: '💬', 
    description: 'Social strategy, community management, and influencer partnerships' 
  },
  content: { 
    name: 'Content Production', 
    icon: '🎬', 
    description: 'Video, photography, copywriting, and creative assets' 
  },
};

export const CLIENT_TYPE_INFO: Record<ClientType, { name: string; icon: string; budgetRange: string }> = {
  enterprise: { 
    name: 'Enterprise', 
    icon: '🏢', 
    budgetRange: '$150k - $400k' 
  },
  midmarket: { 
    name: 'Mid-Market', 
    icon: '🏬', 
    budgetRange: '$50k - $150k' 
  },
  startup: { 
    name: 'Startup', 
    icon: '🚀', 
    budgetRange: '$20k - $60k' 
  },
  nonprofit: { 
    name: 'Non-Profit', 
    icon: '💚', 
    budgetRange: '$10k - $35k' 
  },
};

export const EVENT_INFO: Record<EventType, { name: string; icon: string; description: string }> = {
  talentPoaching: {
    name: 'Talent Poaching',
    icon: '🎯',
    description: 'A competitor is aggressively recruiting your team. Staff costs increase.',
  },
  viralTrend: {
    name: 'Viral Trend',
    icon: '📈',
    description: 'A viral trend creates sudden demand for social campaigns.',
  },
  budgetCuts: {
    name: 'Budget Cuts',
    icon: '✂️',
    description: 'Economic uncertainty causes clients to reduce budgets.',
  },
  aiTools: {
    name: 'AI Tools Launch',
    icon: '🤖',
    description: 'New AI tools boost productivity for tech-invested agencies.',
  },
  industryAward: {
    name: 'Industry Award',
    icon: '🏆',
    description: 'Your recent work gains industry recognition.',
  },
  keyDeparture: {
    name: 'Key Staff Departure',
    icon: '👋',
    description: 'A senior team member leaves for a competitor.',
  },
  referralSurge: {
    name: 'Referral Surge',
    icon: '🤝',
    description: 'Happy clients are referring new business your way.',
  },
};