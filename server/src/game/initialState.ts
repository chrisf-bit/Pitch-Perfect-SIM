// server/src/game/initialState.ts

import { TeamState, TeamInputs, GameLevel } from '../types';
import { SeededRandom } from '../utils/randomSeed';

export function createInitialTeamState(
  teamId: string,
  companyName: string,
  level: GameLevel,
  random: SeededRandom
): TeamState {
  const initialInputs = createDefaultInputs();
  
  // Q1 starting metrics
  const q1Results = {
    quarter: 1,
    revenue: 0,
    costs: 200000,  // Staff costs for 8 people
    profit: -200000,
    clientsWon: 0,
    clientsLost: 0,
    hoursDelivered: 0,
    utilizationRate: 0,
  };
  
  const q1Metrics = {
    quarter: 1,
    cash: 500000,
    reputation: 50,
    staff: 8,
    burnout: 0,
    techLevel: 1,
    trainingLevel: 1,
    processLevel: 1,
    marketPresence: 0,
    activeClients: 0,
  };
  
  return {
    teamId,
    companyName,
    quarter: 1,
    level,
    cash: 500000,
    reputation: 50,
    staff: 8,
    burnout: 0,
    techLevel: 1,
    trainingLevel: 1,
    processLevel: 1,
    marketPresence: 0,
    clients: [],
    quarterlyResults: [q1Results],
    agencyMetrics: [q1Metrics],
    currentInputs: initialInputs,
    previousInputs: [],
    submittedThisQuarter: false,
    cumulativeProfit: 0,
    cumulativeRevenue: 0,
  };
}

export function createDefaultInputs(): TeamInputs {
  return {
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
}
