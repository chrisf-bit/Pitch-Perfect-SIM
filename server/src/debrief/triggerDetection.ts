// ============================================================================
// TRIGGER DETECTION ENGINE
// Analyzes team decisions and game state to fire relevant triggers
// ============================================================================

import { TriggerType, TriggerResult } from './debriefQuestions';

// Adjust these thresholds based on your game balance
const THRESHOLDS = {
  HEAVY_DISCOUNT_PCT: 15,           // Discount > 15% considered heavy
  HEAVY_DISCOUNT_COUNT: 2,          // Must do it at least twice
  AGGRESSIVE_BID_PCT: 75,           // Bidding on 75%+ of opportunities
  SELECTIVE_BID_PCT: 40,            // Bidding on <40% of opportunities
  LOW_MORALE: 50,                   // Morale below 50 is concerning
  MORALE_DROP: 20,                  // Drop of 20+ points is significant
  MORALE_RECOVERY: 15,              // Recovery of 15+ points
  EARLY_INVESTMENT_TOTAL: 50000,    // Significant early investment (Q1-Q2)
  FINANCIAL_VOLATILITY_PCT: 30,     // Cash/profit swings of 30%+
  NEAR_BANKRUPTCY_CASH: 10000,      // Cash below this is danger zone
  CAPACITY_CRUNCH_UTIL: 95,         // Utilization above 95%
  UNDERUTILIZATION: 50,             // Utilization below 50%
  LEAD_THRESHOLD: 15,               // % ahead to be considered "leading"
  PRICE_PREMIUM_PCT: 10,            // Pricing 10%+ above average
};

// --- INTERFACES FOR GAME STATE ---
// Adjust these to match your actual game state structure

interface TeamQuarterState {
  quarter: number;
  cash: number;
  revenue: number;
  profit: number;
  morale: number;
  utilization: number;
  marketShare: number;
  bidsSubmitted: number;
  bidsWon: number;
  totalOpportunities: number;
  avgDiscountPct: number;
  avgPricePct: number;           // vs market average (100 = average)
  trainingInvestment: number;
  rdInvestment: number;
  marketingInvestment: number;
}

interface TeamGameHistory {
  teamId: string;
  teamName: string;
  quarters: TeamQuarterState[];
  finalRank: number;
  peakRank: number;
  lowestRank: number;
}

interface GameContext {
  totalTeams: number;
  avgPriceByQuarter: number[];    // Average price across all teams per quarter
  leaderByQuarter: string[];      // Team ID of leader each quarter
}

// --- TRIGGER DETECTION FUNCTIONS ---

export function detectTriggers(
  team: TeamGameHistory, 
  gameContext: GameContext
): TriggerResult[] {
  const triggers: TriggerResult[] = [];
  const q = team.quarters;
  const numQuarters = q.length;

  // --- PRICING TRIGGERS ---
  
  // Heavy discounting
  const heavyDiscountQuarters = q.filter(
    quarter => quarter.avgDiscountPct > THRESHOLDS.HEAVY_DISCOUNT_PCT
  );
  triggers.push({
    type: 'heavy_discounting',
    fired: heavyDiscountQuarters.length >= THRESHOLDS.HEAVY_DISCOUNT_COUNT,
    intensity: Math.min(1, heavyDiscountQuarters.length / numQuarters),
    context: heavyDiscountQuarters.length > 0 
      ? `Discounted ${Math.round(avg(heavyDiscountQuarters.map(q => q.avgDiscountPct)))}% avg in Q${heavyDiscountQuarters.map(q => q.quarter).join(', Q')}`
      : 'No significant discounting',
    quarters: heavyDiscountQuarters.map(q => q.quarter)
  });

  // Premium pricing
  const premiumQuarters = q.filter(
    quarter => quarter.avgPricePct > 100 + THRESHOLDS.PRICE_PREMIUM_PCT
  );
  triggers.push({
    type: 'premium_pricing',
    fired: premiumQuarters.length >= numQuarters / 2,
    intensity: premiumQuarters.length / numQuarters,
    context: premiumQuarters.length > 0
      ? `Priced ${Math.round(avg(premiumQuarters.map(q => q.avgPricePct)) - 100)}% above market avg`
      : 'Priced at or below market',
    quarters: premiumQuarters.map(q => q.quarter)
  });

  // Price war (heavy discounting + low margins)
  const priceWarQuarters = q.filter(
    quarter => quarter.avgDiscountPct > THRESHOLDS.HEAVY_DISCOUNT_PCT && 
               quarter.profit < quarter.revenue * 0.05
  );
  triggers.push({
    type: 'price_war',
    fired: priceWarQuarters.length >= 2,
    intensity: priceWarQuarters.length / numQuarters,
    context: priceWarQuarters.length > 0
      ? `Heavy discounting with thin margins in Q${priceWarQuarters.map(q => q.quarter).join(', Q')}`
      : 'No price war behavior',
    quarters: priceWarQuarters.map(q => q.quarter)
  });

  // --- BIDDING BEHAVIOR ---

  const bidRates = q.map(quarter => 
    quarter.totalOpportunities > 0 
      ? (quarter.bidsSubmitted / quarter.totalOpportunities) * 100 
      : 0
  );
  const avgBidRate = avg(bidRates);

  triggers.push({
    type: 'aggressive_bidding',
    fired: avgBidRate > THRESHOLDS.AGGRESSIVE_BID_PCT,
    intensity: Math.min(1, avgBidRate / 100),
    context: `Bid on ${Math.round(avgBidRate)}% of opportunities on average`,
    quarters: q.filter((_, i) => bidRates[i] > THRESHOLDS.AGGRESSIVE_BID_PCT).map(q => q.quarter)
  });

  triggers.push({
    type: 'selective_bidding',
    fired: avgBidRate < THRESHOLDS.SELECTIVE_BID_PCT,
    intensity: 1 - (avgBidRate / 100),
    context: `Bid on only ${Math.round(avgBidRate)}% of opportunities`,
    quarters: q.filter((_, i) => bidRates[i] < THRESHOLDS.SELECTIVE_BID_PCT).map(q => q.quarter)
  });

  // --- MORALE / CAPACITY ---

  const lowMoraleQuarters = q.filter(quarter => quarter.morale < THRESHOLDS.LOW_MORALE);
  triggers.push({
    type: 'low_morale',
    fired: lowMoraleQuarters.length > 0,
    intensity: lowMoraleQuarters.length > 0 
      ? 1 - (Math.min(...lowMoraleQuarters.map(q => q.morale)) / 100)
      : 0,
    context: lowMoraleQuarters.length > 0
      ? `Morale dropped to ${Math.min(...lowMoraleQuarters.map(q => q.morale))} in Q${lowMoraleQuarters.map(q => q.quarter).join(', Q')}`
      : 'Morale stayed healthy',
    quarters: lowMoraleQuarters.map(q => q.quarter)
  });

  // Morale recovery (dropped then recovered)
  const moraleDips = findMoraleDips(q);
  triggers.push({
    type: 'morale_recovery',
    fired: moraleDips.some(dip => dip.recovered),
    intensity: moraleDips.filter(d => d.recovered).length > 0 ? 0.8 : 0,
    context: moraleDips.some(dip => dip.recovered)
      ? `Recovered morale after dip in Q${moraleDips.find(d => d.recovered)?.quarter}`
      : 'No significant morale recovery',
    quarters: moraleDips.filter(d => d.recovered).map(d => d.quarter)
  });

  // Capacity crunch
  const crunchQuarters = q.filter(quarter => quarter.utilization > THRESHOLDS.CAPACITY_CRUNCH_UTIL);
  triggers.push({
    type: 'capacity_crunch',
    fired: crunchQuarters.length > 0,
    intensity: crunchQuarters.length / numQuarters,
    context: crunchQuarters.length > 0
      ? `Utilization hit ${Math.max(...crunchQuarters.map(q => q.utilization))}% in Q${crunchQuarters.map(q => q.quarter).join(', Q')}`
      : 'Capacity well managed',
    quarters: crunchQuarters.map(q => q.quarter)
  });

  // Underutilization
  const underutilQuarters = q.filter(quarter => quarter.utilization < THRESHOLDS.UNDERUTILIZATION);
  triggers.push({
    type: 'underutilization',
    fired: underutilQuarters.length >= 2,
    intensity: underutilQuarters.length / numQuarters,
    context: underutilQuarters.length > 0
      ? `Utilization below ${THRESHOLDS.UNDERUTILIZATION}% in Q${underutilQuarters.map(q => q.quarter).join(', Q')}`
      : 'Good utilization',
    quarters: underutilQuarters.map(q => q.quarter)
  });

  // --- INVESTMENT PATTERNS ---

  const earlyInvestment = q.slice(0, 2).reduce(
    (sum, quarter) => sum + quarter.trainingInvestment + quarter.rdInvestment, 
    0
  );
  triggers.push({
    type: 'early_investment',
    fired: earlyInvestment > THRESHOLDS.EARLY_INVESTMENT_TOTAL,
    intensity: Math.min(1, earlyInvestment / (THRESHOLDS.EARLY_INVESTMENT_TOTAL * 2)),
    context: earlyInvestment > 0
      ? `Invested $${(earlyInvestment / 1000).toFixed(0)}k in training/R&D in Q1-Q2`
      : 'No early investment',
    quarters: [1, 2]
  });

  const totalInvestment = q.reduce(
    (sum, quarter) => sum + quarter.trainingInvestment + quarter.rdInvestment,
    0
  );
  triggers.push({
    type: 'no_investment',
    fired: totalInvestment < THRESHOLDS.EARLY_INVESTMENT_TOTAL / 2,
    intensity: 1 - Math.min(1, totalInvestment / THRESHOLDS.EARLY_INVESTMENT_TOTAL),
    context: totalInvestment > 0
      ? `Only $${(totalInvestment / 1000).toFixed(0)}k total investment in training/R&D`
      : 'No investment in training or R&D',
    quarters: []
  });

  // --- FINANCIAL HEALTH ---

  const cashValues = q.map(quarter => quarter.cash);
  const cashVolatility = calculateVolatility(cashValues);
  const profitVolatility = calculateVolatility(q.map(quarter => quarter.profit));
  
  triggers.push({
    type: 'financial_volatility',
    fired: cashVolatility > THRESHOLDS.FINANCIAL_VOLATILITY_PCT || 
           profitVolatility > THRESHOLDS.FINANCIAL_VOLATILITY_PCT,
    intensity: Math.max(cashVolatility, profitVolatility) / 100,
    context: `Cash volatility: ${cashVolatility.toFixed(0)}%, Profit volatility: ${profitVolatility.toFixed(0)}%`,
    quarters: []
  });

  const nearBankruptcyQuarters = q.filter(quarter => quarter.cash < THRESHOLDS.NEAR_BANKRUPTCY_CASH);
  triggers.push({
    type: 'near_bankruptcy',
    fired: nearBankruptcyQuarters.length > 0,
    intensity: nearBankruptcyQuarters.length > 0 
      ? 1 - (Math.min(...nearBankruptcyQuarters.map(q => q.cash)) / THRESHOLDS.NEAR_BANKRUPTCY_CASH)
      : 0,
    context: nearBankruptcyQuarters.length > 0
      ? `Cash dropped to $${Math.min(...nearBankruptcyQuarters.map(q => q.cash)).toLocaleString()} in Q${nearBankruptcyQuarters.map(q => q.quarter).join(', Q')}`
      : 'Financial position stayed healthy',
    quarters: nearBankruptcyQuarters.map(q => q.quarter)
  });

  // Strong growth (consistent profit growth)
  const profitGrowth = q.slice(1).map((quarter, i) => 
    q[i].profit > 0 ? ((quarter.profit - q[i].profit) / q[i].profit) * 100 : 0
  );
  const consistentGrowth = profitGrowth.filter(g => g > 5).length >= numQuarters - 2;
  triggers.push({
    type: 'strong_growth',
    fired: consistentGrowth && team.finalRank <= Math.ceil(gameContext.totalTeams / 3),
    intensity: consistentGrowth ? 0.8 : 0,
    context: consistentGrowth 
      ? `Consistent profit growth, finished rank ${team.finalRank}`
      : 'Mixed financial performance',
    quarters: []
  });

  // --- STRATEGIC PATTERNS ---

  // Strategy pivot (significant change in behavior mid-game)
  const pivot = detectStrategyPivot(q);
  triggers.push({
    type: 'strategy_pivot',
    fired: pivot.detected,
    intensity: pivot.detected ? 0.9 : 0,
    context: pivot.detected 
      ? `Major strategy shift in Q${pivot.quarter}: ${pivot.description}`
      : 'Consistent strategy throughout',
    quarters: pivot.detected ? [pivot.quarter] : []
  });

  // Consistent strategy
  triggers.push({
    type: 'consistent_strategy',
    fired: !pivot.detected,
    intensity: pivot.detected ? 0 : 0.7,
    context: pivot.detected ? 'Strategy varied' : 'Maintained consistent approach',
    quarters: []
  });

  // --- COMPETITIVE POSITION ---

  // Market leader
  const ledQuarters = gameContext.leaderByQuarter.filter(leader => leader === team.teamId).length;
  triggers.push({
    type: 'market_leader',
    fired: ledQuarters >= numQuarters / 2 || team.finalRank === 1,
    intensity: ledQuarters / numQuarters,
    context: ledQuarters > 0 
      ? `Led the market for ${ledQuarters} quarters, finished #${team.finalRank}`
      : `Finished rank #${team.finalRank}`,
    quarters: gameContext.leaderByQuarter
      .map((leader, i) => leader === team.teamId ? i + 1 : null)
      .filter(q => q !== null) as number[]
  });

  // Comeback
  const wasBottom = team.lowestRank >= gameContext.totalTeams - 1;
  const finishedTop = team.finalRank <= Math.ceil(gameContext.totalTeams / 3);
  triggers.push({
    type: 'comeback',
    fired: wasBottom && finishedTop,
    intensity: wasBottom && finishedTop ? 0.9 : 0,
    context: wasBottom && finishedTop
      ? `Recovered from rank #${team.lowestRank} to finish #${team.finalRank}`
      : 'No major comeback',
    quarters: []
  });

  // Early lead lost
  const hadEarlyLead = gameContext.leaderByQuarter.slice(0, 2).includes(team.teamId);
  const finishedPoorly = team.finalRank > Math.ceil(gameContext.totalTeams / 2);
  triggers.push({
    type: 'early_lead_lost',
    fired: hadEarlyLead && finishedPoorly,
    intensity: hadEarlyLead && finishedPoorly ? 0.9 : 0,
    context: hadEarlyLead && finishedPoorly
      ? `Led early but finished #${team.finalRank}`
      : hadEarlyLead ? 'Maintained early advantage' : 'Did not lead early',
    quarters: []
  });

  return triggers;
}

// --- HELPER FUNCTIONS ---

function avg(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

function calculateVolatility(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = avg(values);
  if (mean === 0) return 0;
  const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
  const stdDev = Math.sqrt(avg(squaredDiffs));
  return (stdDev / Math.abs(mean)) * 100;
}

interface MoraleDip {
  quarter: number;
  lowPoint: number;
  recovered: boolean;
}

function findMoraleDips(quarters: TeamQuarterState[]): MoraleDip[] {
  const dips: MoraleDip[] = [];
  
  for (let i = 1; i < quarters.length - 1; i++) {
    const prev = quarters[i - 1].morale;
    const curr = quarters[i].morale;
    const next = quarters[i + 1].morale;
    
    if (curr < prev - THRESHOLDS.MORALE_DROP) {
      dips.push({
        quarter: quarters[i].quarter,
        lowPoint: curr,
        recovered: next > curr + THRESHOLDS.MORALE_RECOVERY
      });
    }
  }
  
  return dips;
}

interface PivotResult {
  detected: boolean;
  quarter: number;
  description: string;
}

function detectStrategyPivot(quarters: TeamQuarterState[]): PivotResult {
  for (let i = 1; i < quarters.length; i++) {
    const prev = quarters[i - 1];
    const curr = quarters[i];
    
    // Check for significant behavior changes
    const bidRateChange = Math.abs(
      (curr.bidsSubmitted / Math.max(1, curr.totalOpportunities)) - 
      (prev.bidsSubmitted / Math.max(1, prev.totalOpportunities))
    ) * 100;
    
    const priceChange = Math.abs(curr.avgPricePct - prev.avgPricePct);
    const investmentChange = Math.abs(
      (curr.trainingInvestment + curr.rdInvestment) - 
      (prev.trainingInvestment + prev.rdInvestment)
    );
    
    if (bidRateChange > 30) {
      return {
        detected: true,
        quarter: curr.quarter,
        description: bidRateChange > 0 ? 'became more aggressive' : 'became more selective'
      };
    }
    
    if (priceChange > 15) {
      return {
        detected: true,
        quarter: curr.quarter,
        description: curr.avgPricePct > prev.avgPricePct ? 'shifted to premium pricing' : 'started discounting'
      };
    }
    
    if (investmentChange > 30000) {
      return {
        detected: true,
        quarter: curr.quarter,
        description: curr.trainingInvestment > prev.trainingInvestment 
          ? 'ramped up investment' 
          : 'cut back on investment'
      };
    }
  }
  
  return { detected: false, quarter: 0, description: '' };
}

export { TeamQuarterState, TeamGameHistory, GameContext };
