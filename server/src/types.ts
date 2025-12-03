// Shared type definitions for Market Masters game

export type GameLevel = 1 | 2 | 3;
export type BikeType = 'mountain' | 'eAssist' | 'carbon' | 'electric';
export type EventType = 'laborStrike' | 'materialPriceIncrease' | 'demandSpike';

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

export interface BikeInput {
  type: BikeType;
  listPrice: number;
  discount: number;
  requestedProduction: number;
  cost: number;
}

export interface TeamInputs {
  marketingExpensePercent: number;
  bikes: BikeInput[];
  productionEfficiencyInvestment: number;
  productionShifts: 1 | 2 | 3;
  newFactoryInvestment: number;
  salesHeadcount: number;
  innovationInvestment: number;
  itInvestment: number;
  debtRequested: number;
  debtPaidOff: number;
}

export interface IncomeStatement {
  quarter: number;
  grossRevenue: number;
  netRevenue: number;
  directMaterialCost: number;
  factory1DirectLaborCost: number;
  factory2DirectLaborCost: number;
  grossProfit: number;
  grossProfitMargin: number;
  rdExpenses: number;
  sellingCosts: number;
  gaExpenses: number;
  productionEfficiencyExpense: number;
  totalOperatingExpenses: number;
  operatingIncome: number;
  operatingMargin: number;
  itExpenses: number;
  warrantLiability: number;
  ebit: number;
  interestExpense: number;
  incomeTaxExpense: number;
  netIncome: number;
  netIncomeMargin: number;
  unitsSold: {
    mountain: number;
    eAssist: number;
    carbon: number;
    electric: number;
    total: number;
  };
}

export interface BalanceSheet {
  quarter: number;
  cash: number;
  accountsReceivable: number;
  inventory: number;
  totalCurrentAssets: number;
  ppe: number;
  totalAssets: number;
  accountsPayable: number;
  accruedWagesBonus: number;
  convertibleLoan: number;
  shortTermDebt: number;
  totalLiabilities: number;
  inventoryByType: {
    mountain: number;
    eAssist: number;
    carbon: number;
    electric: number;
  };
}

export interface CashFlowStatement {
  quarter: number;
  ebit: number;
  depreciationAmortization: number;
  provisionForLosses: number;
  changeInAR: number;
  changeInInventory: number;
  changeInAP: number;
  warrantyExpenses: number;
  interestPaid: number;
  incomeTaxesPaid: number;
  netCashFromOperations: number;
  borrowing: number;
  loanRepayment: number;
  netCashFromFinancing: number;
  netCashIncrease: number;
  cashAtEndOfQuarter: number;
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
  companyName: string;
  quarter: number;
  level: GameLevel;  // ← ADD THIS LINE
  incomeStatements: IncomeStatement[];
  balanceSheets: BalanceSheet[];
  cashFlows: CashFlowStatement[];
  currentInputs: TeamInputs;
  previousInputs: TeamInputs[];
  factoryEfficiency: number;
  hasFactory2: boolean;
  hasElectricBike: boolean;
  cumulativeProfit: number;
  cumulativeRevenue: number;
  submittedThisQuarter: boolean;
  isBankrupt?: boolean;  // ← Add this
  bankruptQuarter?: number;  // ← Add this (optional: track when they went bankrupt)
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
