// server/src/game/engine.ts
// Core game calculation engine for Pitch Perfect agency simulation

import {
  TeamState,
  TeamInputs,
  GameEvent,
  QuarterlyResults,
  AgencyMetrics,
  GameLevel,
  ServiceLineType,
  ClientOpportunity,
  WonClient,
  PitchInput,
} from '../types';
import { SeededRandom } from '../utils/randomSeed';

// =============================================================================
// MAIN ENGINE FUNCTION
// =============================================================================

/**
 * Main engine function: processes one quarter for a team
 * 
 * @param team - Current team state
 * @param inputs - Team's submitted inputs for this quarter
 * @param allTeams - All teams in the game (for market share calculations)
 * @param opportunities - Available client opportunities this quarter
 * @param events - Active random events this quarter
 * @param level - Game complexity level (1, 2, or 3)
 * @param random - Seeded random number generator
 * @returns Updated team state with new metrics
 */
export function processQuarter(
  team: TeamState,
  inputs: TeamInputs,
  allTeams: TeamState[],
  opportunities: ClientOpportunity[],
  events: GameEvent[],
  level: GameLevel,
  random: SeededRandom
): TeamState {
  const quarter = team.quarter + 1;

  // Step 1: Process pitches and determine wins
  const { wonClients, lostPitches, totalRevenue } = processPitches(
    team,
    inputs,
    opportunities,
    allTeams,
    events,
    random
  );

  // Step 2: Calculate capacity and utilization
  const capacity = calculateCapacity(team, inputs);
  const hoursRequired = wonClients.reduce((sum, c) => sum + estimateHours(c), 0);
  const utilizationRate = capacity.totalCapacity > 0 
    ? hoursRequired / capacity.totalCapacity 
    : 0;

  // Step 3: Calculate costs
  const costs = calculateCosts(team, inputs, events);

  // Step 4: Calculate profit
  const profit = totalRevenue - costs.total;

  // Step 5: Update burnout based on utilization and investments
  const newBurnout = updateBurnout(team, inputs, utilizationRate, events);

  // Step 6: Update reputation based on quality and delivery
  const newReputation = updateReputation(team, inputs, wonClients, utilizationRate, events);

  // Step 7: Process staffing changes
  let newStaff = team.staff;
  if (inputs.hiringDecision === 'hire') {
    newStaff = Math.min(20, team.staff + inputs.hireCount);
  } else if (inputs.hiringDecision === 'layoff') {
    newStaff = Math.max(3, team.staff - inputs.layoffCount);
  }

  // Step 8: Update capability levels from investments
  const newTechLevel = updateTechLevel(team, inputs);
  const newTrainingLevel = updateTrainingLevel(team, inputs);
  const newProcessLevel = updateProcessLevel(team, inputs);

  // Step 9: Update market presence
  const newMarketPresence = updateMarketPresence(team, inputs, wonClients);

  // Step 10: Calculate new cash position
  const newCash = team.cash + profit;

  // Step 11: Create quarterly results record
  const quarterlyResult: QuarterlyResults = {
    quarter,
    revenue: totalRevenue,
    costs: costs.total,
    profit,
    clientsWon: wonClients.length,
    clientsLost: lostPitches,
    hoursDelivered: Math.min(hoursRequired, capacity.totalCapacity),
    utilizationRate: Math.min(utilizationRate, 2.0), // Cap display at 200%
  };

  // Step 12: Create agency metrics record
  const agencyMetric: AgencyMetrics = {
    quarter,
    cash: newCash,
    reputation: newReputation,
    staff: newStaff,
    burnout: newBurnout,
    techLevel: newTechLevel,
    trainingLevel: newTrainingLevel,
    processLevel: newProcessLevel,
    marketPresence: newMarketPresence,
    activeClients: team.clients.length + wonClients.length,
  };

  // Step 13: Check for bankruptcy
  const isBankrupt = newCash < 0;

  // Return updated team state
  return {
    ...team,
    quarter,
    cash: newCash,
    reputation: newReputation,
    staff: newStaff,
    burnout: newBurnout,
    techLevel: newTechLevel,
    trainingLevel: newTrainingLevel,
    processLevel: newProcessLevel,
    marketPresence: newMarketPresence,
    clients: [...team.clients, ...wonClients],
    quarterlyResults: [...team.quarterlyResults, quarterlyResult],
    agencyMetrics: [...team.agencyMetrics, agencyMetric],
    previousInputs: [...team.previousInputs, inputs],
    currentInputs: createDefaultInputs(),
    submittedThisQuarter: false,
    cumulativeProfit: team.cumulativeProfit + profit,
    cumulativeRevenue: team.cumulativeRevenue + totalRevenue,
    isBankrupt,
    bankruptQuarter: isBankrupt && !team.isBankrupt ? quarter : team.bankruptQuarter,
  };
}

// =============================================================================
// PITCH PROCESSING
// =============================================================================

/**
 * Process all pitches and determine which clients are won
 */
function processPitches(
  team: TeamState,
  inputs: TeamInputs,
  opportunities: ClientOpportunity[],
  allTeams: TeamState[],
  events: GameEvent[],
  random: SeededRandom
): { wonClients: WonClient[]; lostPitches: number; totalRevenue: number } {
  const wonClients: WonClient[] = [];
  let lostPitches = 0;
  let totalRevenue = 0;

  inputs.pitches.forEach(pitch => {
    // Find the opportunity details
    const opportunity = opportunities.find(o => o.id === pitch.opportunityId);
    if (!opportunity) return;

    // Calculate win probability
    const winChance = calculateWinChance(pitch, team, allTeams, events, random);
    
    // Roll for success
    const roll = random.nextFloat(0, 100);
    const won = roll < winChance;

    if (won) {
      const effectiveRevenue = pitch.budget * (1 - pitch.discount / 100);
      totalRevenue += effectiveRevenue;

      wonClients.push({
        opportunityId: pitch.opportunityId,
        clientName: pitch.clientName,
        clientType: pitch.clientType,
        serviceLine: pitch.serviceLine,
        budget: pitch.budget,
        discount: pitch.discount,
        revenue: effectiveRevenue,
        complexity: pitch.complexity,
        deadline: pitch.deadline,
        wonInQuarter: team.quarter + 1,
      });
    } else {
      lostPitches++;
    }
  });

  return { wonClients, lostPitches, totalRevenue };
}

/**
 * Calculate the probability of winning a pitch (0-100)
 */
function calculateWinChance(
  pitch: PitchInput,
  team: TeamState,
  allTeams: TeamState[],
  events: GameEvent[],
  random: SeededRandom
): number {
  let baseChance = 35; // Start at 35%

  // === REPUTATION IMPACT (+/- up to 25%) ===
  // Reputation 50 = neutral, 100 = +25%, 0 = -25%
  baseChance += (team.reputation - 50) * 0.5;

  // === DISCOUNT IMPACT (up to +24%) ===
  // Higher discount = higher chance, but diminishing returns
  baseChance += pitch.discount * 0.8;

  // === SERVICE LINE SPECIALIZATION ===
  // Tech level helps digital/social
  if (pitch.serviceLine === 'digital' || pitch.serviceLine === 'social') {
    baseChance += team.techLevel * 3;
  }
  // Training level helps brand/content
  if (pitch.serviceLine === 'brand' || pitch.serviceLine === 'content') {
    baseChance += team.trainingLevel * 3;
  }

  // === MARKET PRESENCE (+up to 10%) ===
  baseChance += team.marketPresence * 0.1;

  // === PROCESS EFFICIENCY (+up to 5%) ===
  baseChance += team.processLevel * 1;

  // === BURNOUT PENALTY (-up to 30%) ===
  if (team.burnout > 30) {
    baseChance -= (team.burnout - 30) * 0.4;
  }

  // === QUALITY LEVEL IMPACT ===
  if (team.currentInputs.qualityLevel === 'premium') {
    baseChance += 8;
  } else if (team.currentInputs.qualityLevel === 'economy') {
    baseChance -= 5;
  }

  // === CLIENT TYPE PREFERENCES ===
  // Enterprise clients value reputation more
  if (pitch.clientType === 'enterprise') {
    baseChance += (team.reputation - 50) * 0.3; // Extra reputation bonus
  }
  // Startups value lower prices
  if (pitch.clientType === 'startup') {
    baseChance += pitch.discount * 0.3; // Extra discount bonus
  }
  // Nonprofits value reputation and discount equally
  if (pitch.clientType === 'nonprofit') {
    baseChance += pitch.discount * 0.2;
    baseChance += (team.reputation - 50) * 0.2;
  }

  // === COMPLEXITY PENALTY ===
  if (pitch.complexity === 'high') {
    baseChance -= 5;
  } else if (pitch.complexity === 'low') {
    baseChance += 3;
  }

  // === URGENT DEADLINE PENALTY ===
  if (pitch.deadline === 'urgent') {
    baseChance -= 3;
    // But process level helps with urgent work
    baseChance += team.processLevel * 0.5;
  }

  // === EVENT MODIFIERS ===
  const referralSurge = events.find(e => e.type === 'referralSurge' && e.active);
  if (referralSurge) {
    baseChance += 10;
  }

  const industryAward = events.find(e => e.type === 'industryAward' && e.active);
  if (industryAward) {
    baseChance += 8;
  }

  const budgetCuts = events.find(e => e.type === 'budgetCuts' && e.active);
  if (budgetCuts) {
    baseChance -= 8;
  }

  // === COMPETITION FACTOR ===
  // If other teams are also pitching, reduce chances
  const competingTeams = allTeams.filter(t => 
    t.teamId !== team.teamId && 
    t.currentInputs.pitches.some(p => p.opportunityId === pitch.opportunityId)
  );
  if (competingTeams.length > 0) {
    // Reduce by 5% per competitor, but compare relative strength
    competingTeams.forEach(competitor => {
      const competitorStrength = competitor.reputation + competitor.marketPresence * 0.5;
      const ourStrength = team.reputation + team.marketPresence * 0.5;
      if (competitorStrength > ourStrength) {
        baseChance -= 8;
      } else {
        baseChance -= 3;
      }
    });
  }

  // Clamp between 5% and 95%
  return Math.max(5, Math.min(95, baseChance));
}

// =============================================================================
// CAPACITY CALCULATIONS
// =============================================================================

/**
 * Calculate team's available capacity in hours
 */
function calculateCapacity(
  team: TeamState,
  inputs: TeamInputs
): {
  staffCapacity: number;
  freelancerCapacity: number;
  totalCapacity: number;
  maxCapacity: number;
} {
  const HOURS_PER_STAFF_PER_QUARTER = 400; // ~100 hrs/month * 4

  // Base capacity from permanent staff
  const baseCapacity = team.staff * HOURS_PER_STAFF_PER_QUARTER;

  // Process level bonus (+5% per level)
  const processBonus = team.processLevel * 0.05;

  // Tech level bonus (+8% per level) - automation helps
  const techBonus = team.techLevel * 0.08;

  // Burnout penalty - high burnout reduces effective capacity
  let burnoutPenalty = 0;
  if (team.burnout > 50) {
    burnoutPenalty = (team.burnout - 50) * 0.01; // Up to 50% reduction
  } else if (team.burnout > 30) {
    burnoutPenalty = (team.burnout - 30) * 0.005; // Smaller penalty
  }

  const staffCapacity = Math.floor(
    baseCapacity * (1 + processBonus + techBonus - burnoutPenalty)
  );

  // Freelancers add extra capacity at $200/hr average
  const freelancerCapacity = Math.floor(inputs.freelancerBudget / 200);

  // Max sustainable capacity (before severe burnout)
  const maxCapacity = Math.floor(baseCapacity * 1.2);

  return {
    staffCapacity,
    freelancerCapacity,
    totalCapacity: staffCapacity + freelancerCapacity,
    maxCapacity,
  };
}

/**
 * Estimate hours required to deliver a client project
 */
function estimateHours(client: WonClient): number {
  // Base hours by service line
  const baseHours: Record<ServiceLineType, number> = {
    brand: 300,      // Strategy is intensive
    digital: 200,    // Campaign management
    social: 150,     // Ongoing but lighter touch
    content: 250,    // Production heavy
  };

  // Scale by budget (larger budgets = more scope)
  const budgetScale = client.budget / 100000;

  // Complexity multiplier
  const complexityMult: Record<string, number> = {
    high: 1.5,
    medium: 1.0,
    low: 0.7,
  };

  // Deadline multiplier (urgent = slightly more hours due to context switching)
  const deadlineMult = client.deadline === 'urgent' ? 1.1 : 1.0;

  return Math.floor(
    baseHours[client.serviceLine] * 
    budgetScale * 
    complexityMult[client.complexity] * 
    deadlineMult
  );
}

// =============================================================================
// COST CALCULATIONS
// =============================================================================

/**
 * Calculate all costs for the quarter
 */
function calculateCosts(
  team: TeamState,
  inputs: TeamInputs,
  events: GameEvent[]
): {
  staffCosts: number;
  freelancerCosts: number;
  investmentCosts: number;
  personnelCosts: number;
  overheadCosts: number;
  total: number;
} {
  // Staff costs: $25k per person per quarter base
  let staffCostPerPerson = 25000;
  
  // Talent poaching event increases staff costs
  const talentPoaching = events.find(e => e.type === 'talentPoaching' && e.active);
  if (talentPoaching) {
    staffCostPerPerson *= 1.15; // 15% increase to retain talent
  }

  const staffCosts = team.staff * staffCostPerPerson;

  // Freelancer costs (direct from input)
  const freelancerCosts = inputs.freelancerBudget;

  // Investment costs
  const investmentCosts = 
    inputs.toolsInvestment +
    inputs.trainingInvestment +
    inputs.marketingSpend +
    inputs.wellbeingInvestment;

  // Personnel change costs
  let personnelCosts = 0;
  if (inputs.hiringDecision === 'hire') {
    personnelCosts = inputs.hireCount * 15000; // Recruiting + onboarding
  } else if (inputs.hiringDecision === 'layoff') {
    personnelCosts = inputs.layoffCount * 30000; // Severance
  }

  // Overhead costs (office, admin, etc.) - scales with team size
  const overheadCosts = team.staff * 5000;

  const total = staffCosts + freelancerCosts + investmentCosts + personnelCosts + overheadCosts;

  return {
    staffCosts,
    freelancerCosts,
    investmentCosts,
    personnelCosts,
    overheadCosts,
    total,
  };
}

// =============================================================================
// BURNOUT & WELLBEING
// =============================================================================

/**
 * Update team burnout level based on workload and investments
 */
function updateBurnout(
  team: TeamState,
  inputs: TeamInputs,
  utilizationRate: number,
  events: GameEvent[]
): number {
  let burnoutChange = 0;

  // Utilization impact
  if (utilizationRate > 1.3) {
    burnoutChange += 20; // Severe overwork
  } else if (utilizationRate > 1.1) {
    burnoutChange += 12; // Heavy overwork
  } else if (utilizationRate > 1.0) {
    burnoutChange += 6;  // Mild overwork
  } else if (utilizationRate > 0.8) {
    burnoutChange += 2;  // Normal work
  } else if (utilizationRate > 0.5) {
    burnoutChange -= 3;  // Light workload, recovery
  } else {
    burnoutChange -= 5;  // Very light, good recovery
  }

  // Wellbeing investment reduces burnout
  if (inputs.wellbeingInvestment > 0) {
    // $10k investment = -3 burnout
    burnoutChange -= Math.floor(inputs.wellbeingInvestment / 10000) * 3;
  }

  // Layoffs increase burnout (survivor guilt, more work)
  if (inputs.hiringDecision === 'layoff') {
    burnoutChange += 8 + inputs.layoffCount * 2;
  }

  // New hires temporarily increase burnout (training overhead)
  if (inputs.hiringDecision === 'hire') {
    burnoutChange += inputs.hireCount * 1;
  }

  // Key departure event
  const keyDeparture = events.find(e => e.type === 'keyDeparture' && e.active);
  if (keyDeparture) {
    burnoutChange += 10;
  }

  // AI tools event can reduce burnout if team has tech investment
  const aiTools = events.find(e => e.type === 'aiTools' && e.active);
  if (aiTools && team.techLevel >= 3) {
    burnoutChange -= 5;
  }

  // Clamp between 0 and 100
  return Math.max(0, Math.min(100, team.burnout + burnoutChange));
}

// =============================================================================
// REPUTATION SYSTEM
// =============================================================================

/**
 * Update agency reputation based on performance
 */
function updateReputation(
  team: TeamState,
  inputs: TeamInputs,
  wonClients: WonClient[],
  utilizationRate: number,
  events: GameEvent[]
): number {
  let reputationChange = 0;

  // Quality level impact
  if (inputs.qualityLevel === 'premium') {
    reputationChange += 4;
  } else if (inputs.qualityLevel === 'economy') {
    reputationChange -= 3;
  }

  // Delivery quality (utilization impact)
  if (utilizationRate <= 1.0) {
    reputationChange += 3; // Good delivery
  } else if (utilizationRate <= 1.2) {
    reputationChange += 0; // Neutral
  } else if (utilizationRate <= 1.4) {
    reputationChange -= 5; // Strained delivery
  } else {
    reputationChange -= 12; // Poor delivery, quality suffers
  }

  // Winning clients builds reputation
  reputationChange += wonClients.length * 2;

  // Winning enterprise clients is extra prestigious
  const enterpriseWins = wonClients.filter(c => c.clientType === 'enterprise').length;
  reputationChange += enterpriseWins * 2;

  // Training investment builds capabilities and reputation
  if (inputs.trainingInvestment > 20000) {
    reputationChange += 2;
  }

  // High burnout hurts reputation (quality suffers)
  if (team.burnout > 70) {
    reputationChange -= 5;
  } else if (team.burnout > 50) {
    reputationChange -= 2;
  }

  // Industry award event
  const industryAward = events.find(e => e.type === 'industryAward' && e.active);
  if (industryAward) {
    reputationChange += 10;
  }

  // Key departure hurts reputation
  const keyDeparture = events.find(e => e.type === 'keyDeparture' && e.active);
  if (keyDeparture) {
    reputationChange -= 5;
  }

  // Clamp between 0 and 100
  return Math.max(0, Math.min(100, team.reputation + reputationChange));
}

// =============================================================================
// CAPABILITY UPGRADES
// =============================================================================

/**
 * Update tech level based on investment
 */
function updateTechLevel(team: TeamState, inputs: TeamInputs): number {
  let newLevel = team.techLevel;

  // Tools investment increases tech level
  if (inputs.toolsInvestment >= 40000) {
    newLevel += 0.5;
  } else if (inputs.toolsInvestment >= 25000) {
    newLevel += 0.3;
  } else if (inputs.toolsInvestment >= 10000) {
    newLevel += 0.1;
  }

  // Cap at level 5
  return Math.min(5, newLevel);
}

/**
 * Update training level based on investment
 */
function updateTrainingLevel(team: TeamState, inputs: TeamInputs): number {
  let newLevel = team.trainingLevel;

  // Training investment increases level
  if (inputs.trainingInvestment >= 30000) {
    newLevel += 0.4;
  } else if (inputs.trainingInvestment >= 15000) {
    newLevel += 0.2;
  } else if (inputs.trainingInvestment >= 5000) {
    newLevel += 0.1;
  }

  // Layoffs can hurt training continuity
  if (inputs.hiringDecision === 'layoff' && inputs.layoffCount >= 2) {
    newLevel -= 0.2;
  }

  // Cap at level 5, floor at 1
  return Math.max(1, Math.min(5, newLevel));
}

/**
 * Update process level based on investment and decisions
 */
function updateProcessLevel(team: TeamState, inputs: TeamInputs): number {
  let newLevel = team.processLevel;

  // Process improvement initiative
  if (inputs.processImprovement) {
    newLevel += 0.3;
  }

  // Tech investment also helps processes
  if (inputs.toolsInvestment >= 20000) {
    newLevel += 0.1;
  }

  // Cap at level 5
  return Math.min(5, newLevel);
}

/**
 * Update market presence based on marketing and wins
 */
function updateMarketPresence(
  team: TeamState,
  inputs: TeamInputs,
  wonClients: WonClient[]
): number {
  let newPresence = team.marketPresence;

  // Marketing spend increases presence
  newPresence += inputs.marketingSpend / 6000; // $60k = +10

  // Winning clients increases presence
  newPresence += wonClients.length * 3;

  // Enterprise wins are especially visible
  const enterpriseWins = wonClients.filter(c => c.clientType === 'enterprise').length;
  newPresence += enterpriseWins * 2;

  // Natural decay if no marketing
  if (inputs.marketingSpend < 10000) {
    newPresence -= 2;
  }

  // Cap at 100, floor at 0
  return Math.max(0, Math.min(100, newPresence));
}

// =============================================================================
// DEFAULT INPUTS
// =============================================================================

/**
 * Create default inputs for a new quarter
 */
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

// =============================================================================
// WINNER CALCULATION
// =============================================================================

/**
 * Calculate final leaderboard rankings
 * Weights: 25% profit, 25% reputation, 20% clients, 15% cash, 15% wellbeing
 */
export function calculateWinner(teams: TeamState[]): string {
  const scores = teams.map(team => {
    // Normalize metrics for fair comparison
    const maxProfit = Math.max(...teams.map(t => t.cumulativeProfit), 1);
    const maxClients = Math.max(...teams.map(t => t.clients.length), 1);
    const maxCash = Math.max(...teams.map(t => t.cash), 1);

    const profitScore = (team.cumulativeProfit / maxProfit) * 100 * 0.25;
    const reputationScore = team.reputation * 0.25;
    const clientScore = (team.clients.length / maxClients) * 100 * 0.20;
    const cashScore = (team.cash / maxCash) * 100 * 0.15;
    const wellbeingScore = (100 - team.burnout) * 0.15;

    const totalScore = profitScore + reputationScore + clientScore + cashScore + wellbeingScore;

    return {
      teamId: team.teamId,
      companyName: team.companyName,
      totalScore,
      breakdown: {
        profitScore,
        reputationScore,
        clientScore,
        cashScore,
        wellbeingScore,
      },
    };
  });

  scores.sort((a, b) => b.totalScore - a.totalScore);
  return scores[0].teamId;
}

/**
 * Get full leaderboard with rankings
 */
export function getLeaderboard(teams: TeamState[]): Array<{
  rank: number;
  teamId: string;
  companyName: string;
  cumulativeProfit: number;
  reputation: number;
  clients: number;
  cash: number;
  burnout: number;
  totalScore: number;
}> {
  const maxProfit = Math.max(...teams.map(t => t.cumulativeProfit), 1);
  const maxClients = Math.max(...teams.map(t => t.clients.length), 1);
  const maxCash = Math.max(...teams.map(t => t.cash), 1);

  const scores = teams.map(team => {
    const profitScore = (team.cumulativeProfit / maxProfit) * 100 * 0.25;
    const reputationScore = team.reputation * 0.25;
    const clientScore = (team.clients.length / maxClients) * 100 * 0.20;
    const cashScore = (team.cash / maxCash) * 100 * 0.15;
    const wellbeingScore = (100 - team.burnout) * 0.15;

    return {
      teamId: team.teamId,
      companyName: team.companyName,
      cumulativeProfit: team.cumulativeProfit,
      reputation: team.reputation,
      clients: team.clients.length,
      cash: team.cash,
      burnout: team.burnout,
      totalScore: profitScore + reputationScore + clientScore + cashScore + wellbeingScore,
    };
  });

  scores.sort((a, b) => b.totalScore - a.totalScore);

  return scores.map((score, index) => ({
    rank: index + 1,
    ...score,
  }));
}

// =============================================================================
// BANKRUPTCY CHECK
// =============================================================================

/**
 * Check if a team has gone bankrupt (cash < 0)
 */
export function checkBankruptcy(teamState: TeamState): boolean {
  if (teamState.cash < 0) {
    console.log(`💀 ${teamState.companyName} has gone BANKRUPT in Q${teamState.quarter}`);
    return true;
  }
  return false;
}

// =============================================================================
// UTILITY EXPORTS
// =============================================================================

export { calculateCapacity, estimateHours };