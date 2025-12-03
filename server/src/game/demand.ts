// server/src/game/demand.ts
// Implements demand allocation logic from Technical Considerations slides 22, 27-28

import { TeamState, TeamInputs, GameLevel, BikeType } from '../types';
import { SeededRandom } from '../utils/randomSeed';

/**
 * Customer-Product Matrix (slide 27)
 * Traditional: 33% Marketing, 33% Price, 33% Tech
 * Tech Savvy: 33% Marketing, 33% Price, 33% Tech (varies by product)
 * Price Sensitive: 10% Marketing, 80% Price, 10% Tech
 */
const CUSTOMER_WEIGHTS = {
  traditional: { marketing: 0.33, price: 0.33, technology: 0.33 },
  techSavvy: { marketing: 0.33, price: 0.33, technology: 0.33 },
  priceSensitive: { marketing: 0.10, price: 0.80, technology: 0.10 },
};

/**
 * Calculate demand allocation across all teams for the quarter
 * Implements: Technical Considerations slides 22, 27-28
 */
export function calculateDemandAllocation(
  team: TeamState,
  inputs: TeamInputs,
  allTeams: TeamState[],
  level: GameLevel,
  quarter: number,
  random: SeededRandom
): {
  teamDemand: { mountain: number; eAssist: number; carbon: number; electric: number };
  marketDemand: { total: number; mountain: number; eAssist: number; carbon: number; electric: number };
} {
  // Step 1: Calculate total market demand with 3% CAGR growth
  const baseMarketDemand = calculateBaseMarketDemand(allTeams, quarter);

  // Step 2: Apply demand spike event if active
  const demandSpike = team.quarter >= 6 ? 1.2 : 1.0; // 20% increase from Q6
  const adjustedMarketDemand = {
    total: baseMarketDemand.total * demandSpike,
    mountain: baseMarketDemand.mountain * demandSpike,
    eAssist: baseMarketDemand.eAssist * demandSpike,
    carbon: baseMarketDemand.carbon * demandSpike,
    electric: baseMarketDemand.electric * demandSpike,
  };

  // Step 3: Calculate each team's share based on marketing investment
  const teamMarketingShares = calculateMarketingShares(allTeams);
  const teamBaseShare = teamMarketingShares.get(team.teamId) || (1 / allTeams.length);

  // Step 4: Allocate demand by bike type based on prior production mix
  const teamTotalDemand = adjustedMarketDemand.total * teamBaseShare;
  const demandByType = allocateDemandByType(
    team,
    allTeams,
    adjustedMarketDemand,
    teamTotalDemand,
    inputs,
    level
  );

  // Step 5: Apply investment-based adjustments (slides 22-23, 27)
  const finalDemand = applyInvestmentAdjustments(
    team,
    allTeams,
    demandByType,
    inputs,
    level
  );

  return {
    teamDemand: finalDemand,
    marketDemand: adjustedMarketDemand,
  };
}

/**
 * Calculate base market demand with 3% CAGR growth
 * Market demand caps from Technical Considerations slide
 */
function calculateBaseMarketDemand(
  allTeams: TeamState[],
  quarter: number
): { total: number; mountain: number; eAssist: number; carbon: number; electric: number } {
  // Fixed market demand caps by quarter (3% CAGR already built in)
  const marketCaps = [
    63516,  // Q1
    65421,  // Q2
    67384,  // Q3
    69406,  // Q4
    71488,  // Q5
    73632,  // Q6
    75841,  // Q7
    78117,  // Q8
  ];
  
  const totalDemand = marketCaps[quarter - 1] || marketCaps[marketCaps.length - 1];
  
  // Split by bike type (assumption based on initial mix)
  return {
    total: totalDemand,
    mountain: totalDemand * 0.40, // 40% mountain bikes
    eAssist: totalDemand * 0.40,  // 40% e-assist
    carbon: totalDemand * 0.20,   // 20% carbon racing
    electric: 0, // Unlocked later via innovation
  };
}

/**
 * Calculate marketing-based market share for each team
 * Highest marketing spender gets +5% demand lift
 * The 5% is redistributed proportionally from all other teams
 */
function calculateMarketingShares(teams: TeamState[]): Map<string, number> {
  const shares = new Map<string, number>();
  const numTeams = teams.length;
  const baseShare = 1 / numTeams;

  if (teams.length === 1) {
    shares.set(teams[0].teamId, 1.0);
    return shares;
  }

  const marketingSpends = teams.map(team => ({
    teamId: team.teamId,
    spend: team.currentInputs.marketingExpensePercent,
  }));

  marketingSpends.sort((a, b) => b.spend - a.spend);
  const highest = marketingSpends[0];
  
  // Check if there's a clear winner (not everyone tied)
  const highestCount = marketingSpends.filter(t => t.spend === highest.spend).length;
  
  if (highestCount === numTeams || highest.spend === 0) {
    // Everyone tied or no one invested → equal shares
    teams.forEach(team => shares.set(team.teamId, baseShare));
    return shares;
  }

  const LIFT = 0.05; // 5% lift for winner
  const nonWinnerCount = numTeams - highestCount;
  const lossPerNonWinner = -LIFT / nonWinnerCount; // Split the loss evenly

  teams.forEach(team => {
    if (team.teamId === highest.teamId) {
      shares.set(team.teamId, baseShare + LIFT); // Winner gets +5%
    } else {
      shares.set(team.teamId, baseShare + lossPerNonWinner); // Others split -5%
    }
  });

  // Normalize to ensure sum = 1.0 (handles rounding)
  const totalShare = Array.from(shares.values()).reduce((sum, val) => sum + val, 0);
  shares.forEach((value, key) => shares.set(key, value / totalShare));

  return shares;
}

/**
 * Allocate demand across bike types based on prior quarter production mix
 */
function allocateDemandByType(
  team: TeamState,
  allTeams: TeamState[],
  marketDemand: { mountain: number; eAssist: number; carbon: number; electric: number },
  teamTotalDemand: number,
  inputs: TeamInputs,
  level: GameLevel
): { mountain: number; eAssist: number; carbon: number; electric: number } {
  const prevIncome = team.incomeStatements[team.incomeStatements.length - 1];
  
  // Use prior quarter's sales mix to allocate demand
  const totalPrevUnits = prevIncome.unitsSold.total || 1;
  const mountainShare = prevIncome.unitsSold.mountain / totalPrevUnits;
  const eAssistShare = prevIncome.unitsSold.eAssist / totalPrevUnits;
  const carbonShare = prevIncome.unitsSold.carbon / totalPrevUnits;
  const electricShare = prevIncome.unitsSold.electric / totalPrevUnits;

  return {
    mountain: teamTotalDemand * mountainShare,
    eAssist: teamTotalDemand * eAssistShare,
    carbon: teamTotalDemand * carbonShare,
    electric: teamTotalDemand * electricShare,
  };
}

/**
 * Apply investment-based demand adjustments (zero-sum per bike type)
 * Implements customer-product matrix from Technical Considerations slides
 */
function applyInvestmentAdjustments(
  team: TeamState,
  allTeams: TeamState[],
  baseDemand: { mountain: number; eAssist: number; carbon: number; electric: number },
  inputs: TeamInputs,
  level: GameLevel
): { mountain: number; eAssist: number; carbon: number; electric: number } {
  const adjustedDemand = { ...baseDemand };

  // Customer segment mix by bike type
  const customerMix = {
    mountain: { traditional: 0.33, techSavvy: 0.33, priceSensitive: 0.33 },
    eAssist: { traditional: 0.10, techSavvy: 0.80, priceSensitive: 0.10 },
    carbon: { traditional: 0.20, techSavvy: 0.40, priceSensitive: 0.40 },
    electric: { traditional: 0.10, techSavvy: 0.80, priceSensitive: 0.10 },
  };

  const LIFT_AMOUNT = 0.05; // 5% lift

  // Process each bike type
  inputs.bikes.forEach(bike => {
    const bikeType = bike.type as BikeType;
    if (baseDemand[bikeType] === 0) return;

    const mix = customerMix[bikeType];
    let adjustmentPercent = 0;

    // Calculate adjustments (these return the team's win/loss status)
    const priceResult = calculatePriceWinLoss(team, allTeams, bikeType);
    const innovationResult = calculateInnovationWinLoss(team, allTeams, bikeType);
    const efficiencyResult = calculateEfficiencyWinLoss(team, allTeams, bikeType);

    // Apply segment-weighted adjustments
    adjustmentPercent += priceResult * mix.priceSensitive;
    adjustmentPercent += innovationResult * mix.techSavvy;
    adjustmentPercent += efficiencyResult * mix.traditional;

    adjustedDemand[bikeType] = Math.max(0, baseDemand[bikeType] * (1 + adjustmentPercent));
  });

  return adjustedDemand;
}

/**
 * Calculate price win/loss (zero-sum per bike type)
 * Winner: Lowest discounted price gets +5%
 * Losers: Split -5% evenly
 */
function calculatePriceWinLoss(
  team: TeamState,
  allTeams: TeamState[],
  bikeType: BikeType
): number {
  if (allTeams.length === 1) return 0;

  const prices = allTeams.map(t => {
    const bike = t.currentInputs.bikes.find(b => b.type === bikeType);
    if (!bike) return { teamId: t.teamId, discountedPrice: Infinity };
    return { 
      teamId: t.teamId, 
      discountedPrice: bike.listPrice * (1 - bike.discount) 
    };
  }).filter(p => p.discountedPrice < Infinity);

  if (prices.length === 0) return 0;

  prices.sort((a, b) => a.discountedPrice - b.discountedPrice);
  const lowest = prices[0];
  const highest = prices[prices.length - 1];

  // Check for clear winner (not everyone tied)
  const lowestCount = prices.filter(p => p.discountedPrice === lowest.discountedPrice).length;
  if (lowestCount === prices.length || lowest.discountedPrice === highest.discountedPrice) {
    return 0; // Everyone tied
  }

  const LIFT = 0.05;
  const nonWinnerCount = prices.length - lowestCount;

  if (team.teamId === lowest.teamId) {
    return LIFT; // Winner gets +5%
  } else {
    return -LIFT / nonWinnerCount; // Others split -5%
  }
}

/**
 * Calculate innovation win/loss (zero-sum per bike type)
 * Winner: Highest innovation investment gets +5% on tech bikes
 * Losers: Split -5% evenly
 */
function calculateInnovationWinLoss(
  team: TeamState,
  allTeams: TeamState[],
  bikeType: BikeType
): number {
  // Only affects tech bikes
  const techBikes: BikeType[] = ['eAssist', 'carbon', 'electric'];
  if (!techBikes.includes(bikeType)) return 0;
  if (allTeams.length === 1) return 0;

  const innovations = allTeams.map(t => ({
    teamId: t.teamId,
    investment: t.currentInputs.innovationInvestment,
  }));

  innovations.sort((a, b) => b.investment - a.investment);
  const highest = innovations[0];

  // Check for clear winner
  const highestCount = innovations.filter(t => t.investment === highest.investment).length;
  if (highestCount === allTeams.length || highest.investment === 0) {
    return 0; // Everyone tied or no one invested
  }

  const LIFT = 0.05;
  const nonWinnerCount = allTeams.length - highestCount;

  if (team.teamId === highest.teamId) {
    return LIFT; // Winner gets +5%
  } else {
    return -LIFT / nonWinnerCount; // Others split -5%
  }
}

/**
 * Calculate efficiency win/loss (zero-sum per bike type)
 * Winner: Highest efficiency investment gets +5% on mountain bikes
 * Losers: Split -5% evenly
 */
function calculateEfficiencyWinLoss(
  team: TeamState,
  allTeams: TeamState[],
  bikeType: BikeType
): number {
  // Only affects mountain bikes
  if (bikeType !== 'mountain') return 0;
  if (allTeams.length === 1) return 0;

  const efficiencies = allTeams.map(t => ({
    teamId: t.teamId,
    investment: t.currentInputs.productionEfficiencyInvestment,
  }));

  efficiencies.sort((a, b) => b.investment - a.investment);
  const highest = efficiencies[0];

  // Check for clear winner
  const highestCount = efficiencies.filter(t => t.investment === highest.investment).length;
  if (highestCount === allTeams.length || highest.investment === 0) {
    return 0; // Everyone tied or no one invested
  }

  const LIFT = 0.05;
  const nonWinnerCount = allTeams.length - highestCount;

  if (team.teamId === highest.teamId) {
    return LIFT; // Winner gets +5%
  } else {
    return -LIFT / nonWinnerCount; // Others split -5%
  }
}
