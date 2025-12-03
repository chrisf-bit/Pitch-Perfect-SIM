// server/src/game/engine.ts
// Core game calculation engine implementing AlixPartners Market Masters logic

import {
  TeamState,
  TeamInputs,
  GameEvent,
  IncomeStatement,
  BalanceSheet,
  CashFlowStatement,
  GameLevel,
  BikeType,
} from '../types';
import { calculateDemandAllocation } from './demand';
import { SeededRandom } from '../utils/randomSeed';
import { generateNotifications } from './notifications';

/**
 * Main engine function: processes one quarter for a team
 * 
 * @param team - Current team state
 * @param inputs - Team's submitted inputs for this quarter
 * @param allTeams - All teams in the game (for market share calculations)
 * @param events - Active random events this quarter
 * @param level - Game complexity level (1, 2, or 3)
 * @param random - Seeded random number generator
 * @returns Updated team state with new financial statements
 */
export function processQuarter(
  team: TeamState,
  inputs: TeamInputs,
  allTeams: TeamState[],
  events: GameEvent[],
  level: GameLevel,
  random: SeededRandom
): TeamState {
  const quarter = team.quarter + 1;
  const prevIncome = team.incomeStatements[team.incomeStatements.length - 1];
  const prevBalance = team.balanceSheets[team.balanceSheets.length - 1];
  
  // Step 1: Calculate demand allocation across teams
  const { teamDemand, marketDemand } = calculateDemandAllocation(
    team,
    inputs,
    allTeams,
    level,
    quarter,
    random
  );

  // Step 2: Apply production constraints and efficiency
  const production = calculateProduction(team, inputs, events, random);

  // Step 3: Calculate sales (min of demand, available supply, and sales capacity)
const sales = calculateSales(teamDemand, production, prevBalance, inputs.salesHeadcount);

  // Step 4: Calculate new Income Statement
  const incomeStatement = calculateIncomeStatement(
    quarter,
    sales,
    production,
    inputs,
    prevIncome,
    team,
    events
  );

  // Step 5: Calculate new Balance Sheet
  const balanceSheet = calculateBalanceSheet(
    quarter,
    prevBalance,
    incomeStatement,
    sales,
    production,
    inputs,
    team
  );

  // Step 6: Calculate Cash Flow Statement
  const cashFlow = calculateCashFlowStatement(
    quarter,
    incomeStatement,
    prevBalance,
    balanceSheet,
    inputs
  );

  // Step 7: Update cumulative metrics
  const cumulativeProfit = team.cumulativeProfit + incomeStatement.netIncome;
  const cumulativeRevenue = team.cumulativeRevenue + incomeStatement.netRevenue;

  // Step 7.5: Check for bankruptcy
  const isBankrupt = balanceSheet.cash < 0;
  const bankruptQuarter = isBankrupt ? quarter : team.bankruptQuarter;

  // Step 8: Check for innovation unlock (electric bike)
  const hasElectricBike = team.hasElectricBike || 
  (inputs.innovationInvestment >= 20);

  // Add electric bike to inputs if just unlocked
let updatedInputs = inputs;
if (hasElectricBike && !team.hasElectricBike) {
  // Just unlocked! Add electric bike to the array
  const hasElectricInInputs = inputs.bikes.some(b => b.type === 'electric');
  if (!hasElectricInInputs) {
    updatedInputs = {
      ...inputs,
      bikes: [
        ...inputs.bikes,
        {
          type: 'electric' as BikeType,
          listPrice: 4500,
          discount: 0,
          requestedProduction: 0,
          cost: 800,
        }
      ]
    };
  }
}

// Step 9: Check for factory 2
const hasFactory2 = team.hasFactory2 || 
  (inputs.newFactoryInvestment >= 50 && (quarter === 3 || quarter === 4) && level === 3);

// Step 9.5: Auto-increase sales headcount by 30% when factory 2 is added
let adjustedInputs = updatedInputs;
if (hasFactory2 && !team.hasFactory2) {
  // Just added factory 2! Increase sales headcount by 30%
  const newSalesHeadcount = Math.ceil(updatedInputs.salesHeadcount * 1.3);
  adjustedInputs = {
    ...updatedInputs,
    salesHeadcount: newSalesHeadcount,
  };
}

// Step 10: Update efficiency if investment made
let newEfficiency = team.factoryEfficiency;
if (inputs.productionEfficiencyInvestment > 0) {
  const investmentPercent = (inputs.productionEfficiencyInvestment * 1000000) / prevIncome.netRevenue;
  if (investmentPercent >= 0.01) { // 1% of sales
    newEfficiency = upgradeEfficiency(team.factoryEfficiency, random);
  }
}

  return {
    ...team,
    quarter,
    incomeStatements: [...team.incomeStatements, incomeStatement],
    balanceSheets: [...team.balanceSheets, balanceSheet],
    cashFlows: [...team.cashFlows, cashFlow],
    previousInputs: [...team.previousInputs, inputs],
    currentInputs: adjustedInputs,
    factoryEfficiency: newEfficiency,
    hasFactory2,
    hasElectricBike,
    cumulativeProfit,
    cumulativeRevenue,
    submittedThisQuarter: false,
    isBankrupt,  // ← Add this
    bankruptQuarter,  // ← Add this
  };
}

/**
 * Calculate actual production based on requested units, efficiency, and events
 * Implements: Technical Considerations slide 23-24
 */
function calculateProduction(
  team: TeamState,
  inputs: TeamInputs,
  events: GameEvent[],
  random: SeededRandom
): { mountain: number; eAssist: number; carbon: number; electric: number; total: number } {
  // Base efficiency with randomness within current range
  const efficiencyRange = getEfficiencyRange(team.factoryEfficiency);
  const actualEfficiency = random.nextFloat(efficiencyRange.min, efficiencyRange.max);

  // Check for labor strike event
  const laborStrike = events.find(e => e.type === 'laborStrike' && e.active);
  const strikeMultiplier = laborStrike ? 0.5 : 1.0; // 50% reduction

  // Calculate max capacity based on shifts and factories
  let maxCapacity = 50000;
  if (inputs.productionShifts === 1) maxCapacity = 25000; // -50%
  if (inputs.productionShifts === 3) maxCapacity = 66500; // +33%
  if (team.hasFactory2) maxCapacity *= 2;

  // Calculate actual production for each bike type
  const production = {
    mountain: 0,
    eAssist: 0,
    carbon: 0,
    electric: 0,
    total: 0,
  };

  inputs.bikes.forEach(bike => {
    const requested = bike.requestedProduction;
    const actual = Math.floor(requested * actualEfficiency * strikeMultiplier);
    
    switch (bike.type) {
      case 'mountain':
        production.mountain = actual;
        break;
      case 'eAssist':
        production.eAssist = actual;
        break;
      case 'carbon':
        production.carbon = actual;
        break;
      case 'electric':
        production.electric = actual;
        break;
    }
  });

  production.total = production.mountain + production.eAssist + production.carbon + production.electric;

  // Cap at max capacity
  if (production.total > maxCapacity) {
    const scaleFactor = maxCapacity / production.total;
    production.mountain = Math.floor(production.mountain * scaleFactor);
    production.eAssist = Math.floor(production.eAssist * scaleFactor);
    production.carbon = Math.floor(production.carbon * scaleFactor);
    production.electric = Math.floor(production.electric * scaleFactor);
    production.total = maxCapacity;
  }

  return production;
}

/**
 * Efficiency range based on current efficiency level
 * Starts at 73-77%, can reach 88-92% with investments
 */
function getEfficiencyRange(currentEfficiency: number): { min: number; max: number } {
  if (currentEfficiency >= 0.88) return { min: 0.88, max: 0.92 };
  if (currentEfficiency >= 0.85) return { min: 0.85, max: 0.89 };
  if (currentEfficiency >= 0.82) return { min: 0.82, max: 0.86 };
  if (currentEfficiency >= 0.79) return { min: 0.79, max: 0.83 };
  if (currentEfficiency >= 0.76) return { min: 0.76, max: 0.80 };
  return { min: 0.73, max: 0.77 }; // Starting range
}

/**
 * Upgrade efficiency range when 1%+ of sales is invested
 * Each upgrade adds 3 basis points (0.03) to the range
 */
function upgradeEfficiency(currentEfficiency: number, random: SeededRandom): number {
  const currentRange = getEfficiencyRange(currentEfficiency);
  const newMin = Math.min(0.88, currentRange.min + 0.03);
  const newMax = Math.min(0.92, currentRange.max + 0.03);
  return random.nextFloat(newMin, newMax);
}

/**
 * Calculate sales based on demand, available supply, and sales capacity
 */
function calculateSales(
  demand: { mountain: number; eAssist: number; carbon: number; electric: number },
  production: { mountain: number; eAssist: number; carbon: number; electric: number },
  prevBalance: BalanceSheet,
  salesHeadcount: number
): { mountain: number; eAssist: number; carbon: number; electric: number; total: number } {
  // Calculate sales capacity from headcount
  const salesCapacity = calculateSalesCapacity(salesHeadcount);
  
  // Calculate potential sales (min of demand and available supply)
  const potentialSales = {
    mountain: Math.min(demand.mountain, production.mountain + prevBalance.inventoryByType.mountain),
    eAssist: Math.min(demand.eAssist, production.eAssist + prevBalance.inventoryByType.eAssist),
    carbon: Math.min(demand.carbon, production.carbon + prevBalance.inventoryByType.carbon),
    electric: Math.min(demand.electric, production.electric + prevBalance.inventoryByType.electric),
    total: 0,
  };
  
  potentialSales.total = potentialSales.mountain + potentialSales.eAssist + 
                         potentialSales.carbon + potentialSales.electric;
  
  // If sales capacity is exceeded, scale down proportionally
  if (potentialSales.total > salesCapacity) {
    const scaleFactor = salesCapacity / potentialSales.total;
    return {
      mountain: Math.floor(potentialSales.mountain * scaleFactor),
      eAssist: Math.floor(potentialSales.eAssist * scaleFactor),
      carbon: Math.floor(potentialSales.carbon * scaleFactor),
      electric: Math.floor(potentialSales.electric * scaleFactor),
      total: salesCapacity,
    };
  }
  
  return potentialSales;
}

/**
 * Calculate sales capacity from headcount
 * Base: 43 heads provide unlimited capacity
 * Additional heads: Diminishing returns (100, 96, 92... down to 0 at +26)
 */
function calculateSalesCapacity(headcount: number): number {
  const baseHeadcount = 43;
  
  // With base headcount, assume very high capacity (effectively unlimited for normal demand)
  if (headcount <= baseHeadcount) {
    return 100000; // High enough to not constrain typical sales
  }
  
  const additionalHeads = headcount - baseHeadcount;
  
  // Capacity table: marginal units per additional head
  const capacityTable = [
    100, 96, 92, 88, 84, 80, 76, 72, 68, 64,  // Heads 1-10
    60, 56, 52, 48, 44, 40, 36, 32, 28, 24,   // Heads 11-20
    20, 16, 12, 8, 4, 0                        // Heads 21-26
  ];
  
  // Calculate cumulative additional capacity
  let additionalCapacity = 0;
  for (let i = 0; i < Math.min(additionalHeads, 26); i++) {
    additionalCapacity += capacityTable[i];
  }
  
  // Base capacity + additional capacity from extra heads
  return 100000 + additionalCapacity;
}

/**
 * Calculate Income Statement for the quarter
 * Implements: Technical Considerations slides 22-25 and Initial Financial Statements slide 26
 */
function calculateIncomeStatement(
  quarter: number,
  sales: { mountain: number; eAssist: number; carbon: number; electric: number; total: number },
  production: { mountain: number; eAssist: number; carbon: number; electric: number },
  inputs: TeamInputs,
  prevIncome: IncomeStatement,
  team: TeamState,
  events: GameEvent[]
): IncomeStatement {
  // Calculate revenue
  let grossRevenue = 0;
  let netRevenue = 0;
  
  inputs.bikes.forEach(bike => {
    const unitsSold = sales[bike.type as BikeType] || 0;
    const discountedPrice = bike.listPrice * (1 - bike.discount);
    grossRevenue += unitsSold * bike.listPrice;
    netRevenue += unitsSold * discountedPrice;
  });

  // Calculate COGS
  const materialPriceEvent = events.find(e => e.type === 'materialPriceIncrease' && e.active);
  const materialCostMultiplier = materialPriceEvent ? 1.2 : 1.0; // 20% increase

  let directMaterialCost = 0;
  inputs.bikes.forEach(bike => {
    const unitsProduced = production[bike.type as BikeType] || 0;
    directMaterialCost += unitsProduced * bike.cost * materialCostMultiplier;
  });

  // Labor costs based on shifts
  let factory1DirectLaborCost = 3750000; // 2 shifts base
  if (inputs.productionShifts === 1) factory1DirectLaborCost = 1875000;
  if (inputs.productionShifts === 3) factory1DirectLaborCost = 5625000;

  let factory2DirectLaborCost = 0;
  if (team.hasFactory2) {
    factory2DirectLaborCost = factory1DirectLaborCost; // Same shifts for both factories
  }

  const grossProfit = netRevenue - directMaterialCost - factory1DirectLaborCost - factory2DirectLaborCost;
  const grossProfitMargin = netRevenue > 0 ? grossProfit / netRevenue : 0;

  // Operating expenses
  const rdExpenses = netRevenue * 0.02; // 2% of revenue
  const sellingCosts = inputs.salesHeadcount * 20000; // $80k per annum FTE
  
  let gaExpenses = netRevenue * 0.11; // 11% of revenue base
  if (team.hasFactory2) gaExpenses *= 1.2; // 20% increase for 2nd factory
  
  // IT investment reduces SG&A by 1.2x (max 20% of initial SG&A)
  const itSavings = Math.min(inputs.itInvestment * 1.2, prevIncome.gaExpenses * 0.2);
  gaExpenses -= itSavings;

  const productionEfficiencyExpense = inputs.productionEfficiencyInvestment * 1000000 * (team.hasFactory2 ? 2 : 1);
  const totalOperatingExpenses = rdExpenses + sellingCosts + gaExpenses + productionEfficiencyExpense;

  const operatingIncome = grossProfit - totalOperatingExpenses;
  const operatingMargin = netRevenue > 0 ? operatingIncome / netRevenue : 0;

  // Marketing expense (from inputs, not in OpEx but affects demand next quarter)
  const marketingExpense = prevIncome.netRevenue * inputs.marketingExpensePercent;
  const itExpenses = inputs.itInvestment * 1000000;
  const warrantLiability = netRevenue * 0.00305; // Approx 0.305%

  const ebit = operatingIncome - itExpenses - warrantLiability;

  // Interest expense (2% of outstanding debt)
  const prevBalance = team.balanceSheets[team.balanceSheets.length - 1];
  const totalDebt = prevBalance.convertibleLoan + prevBalance.shortTermDebt;
  const interestExpense = totalDebt * 0.02;

  const incomeTaxExpense = Math.max(0, ebit - interestExpense) * 0.24; // 24% tax rate
  const netIncome = ebit - interestExpense - incomeTaxExpense;
  const netIncomeMargin = netRevenue > 0 ? netIncome / netRevenue : 0;

  return {
    quarter,
    grossRevenue,
    netRevenue,
    directMaterialCost,
    factory1DirectLaborCost,
    factory2DirectLaborCost,
    grossProfit,
    grossProfitMargin,
    rdExpenses,
    sellingCosts,
    gaExpenses,
    productionEfficiencyExpense,
    totalOperatingExpenses,
    operatingIncome,
    operatingMargin,
    itExpenses,
    warrantLiability,
    ebit,
    interestExpense,
    incomeTaxExpense,
    netIncome,
    netIncomeMargin,
    unitsSold: {
      mountain: sales.mountain,
      eAssist: sales.eAssist,
      carbon: sales.carbon,
      electric: sales.electric,
      total: sales.total,
    },
  };
}

/**
 * Calculate Balance Sheet for the quarter
 */
function calculateBalanceSheet(
  quarter: number,
  prevBalance: BalanceSheet,
  income: IncomeStatement,
  sales: { mountain: number; eAssist: number; carbon: number; electric: number },
  production: { mountain: number; eAssist: number; carbon: number; electric: number },
  inputs: TeamInputs,
  team: TeamState
): BalanceSheet {
  // Calculate new inventory
  const inventoryByType = {
    mountain: Math.max(0, prevBalance.inventoryByType.mountain + production.mountain - sales.mountain),
    eAssist: Math.max(0, prevBalance.inventoryByType.eAssist + production.eAssist - sales.eAssist),
    carbon: Math.max(0, prevBalance.inventoryByType.carbon + production.carbon - sales.carbon),
    electric: Math.max(0, prevBalance.inventoryByType.electric + production.electric - sales.electric),
  };

  // Inventory value at cost
  let inventoryValue = 0;
  inputs.bikes.forEach(bike => {
    inventoryValue += inventoryByType[bike.type as BikeType] * bike.cost;
  });

  // Accounts receivable (5% of revenue, assumption)
  const accountsReceivable = income.netRevenue * 0.05;

  // Cash calculation (simplified - full calculation in cash flow)
  let cash = prevBalance.cash;
  cash += income.netIncome; // Add net income
  cash += inputs.debtRequested * 1000000; // Add new debt
  cash -= inputs.debtPaidOff * 1000000; // Subtract debt payments
  cash -= inputs.newFactoryInvestment * 1000000; // Factory investment
  cash -= income.itExpenses; // IT investment
  cash -= income.productionEfficiencyExpense; // Efficiency investment
  
  // Q5 covenant: Force debt payment
  if (quarter === 5 && prevBalance.convertibleLoan > 0) {
    cash -= prevBalance.convertibleLoan;
  }
  
  // Q8 covenant: Force remaining debt payment
  if (quarter === 8 && prevBalance.shortTermDebt > 0) {
    cash -= prevBalance.shortTermDebt;
  }

  const totalCurrentAssets = cash + accountsReceivable + inventoryValue;
  
  // PPE with depreciation
  let ppe = prevBalance.ppe * 0.95; // 5% depreciation
  if (inputs.newFactoryInvestment > 0) {
    ppe += inputs.newFactoryInvestment * 1000000;
  }

  const totalAssets = totalCurrentAssets + ppe;

  // Liabilities
  const accountsPayable = income.gaExpenses * 0.1; // 10% of G&A
  const accruedWagesBonus = income.sellingCosts * 0.1; // 10% of selling costs
  
  let convertibleLoan = prevBalance.convertibleLoan;
  let shortTermDebt = prevBalance.shortTermDebt;
  
// Apply debt payments (pay off Q5 debt first, then Q8 debt)
let remainingPayment = inputs.debtPaidOff * 1000000;

// First, pay off Q5 debt (convertible loan)
if (convertibleLoan > 0 && remainingPayment > 0) {
  const q5Payment = Math.min(convertibleLoan, remainingPayment);
  convertibleLoan -= q5Payment;
  remainingPayment -= q5Payment;
}

// Then, pay off Q8 debt (short-term debt)
if (shortTermDebt > 0 && remainingPayment > 0) {
  const q8Payment = Math.min(shortTermDebt, remainingPayment);
  shortTermDebt -= q8Payment;
}

// Add new debt (goes to Q8 debt pool)
shortTermDebt += inputs.debtRequested * 1000000;

// Forced covenant payments
if (quarter === 6 && convertibleLoan > 0) {
  convertibleLoan = 0; // Auto-payoff remaining Q5 debt
}
if (quarter === 8 && shortTermDebt > 0) {
  shortTermDebt = 0; // Auto-payoff remaining Q8 debt
}

  const totalLiabilities = accountsPayable + accruedWagesBonus + convertibleLoan + shortTermDebt;

  return {
    quarter,
    cash,
    accountsReceivable,
    inventory: inventoryValue,
    totalCurrentAssets,
    ppe,
    totalAssets,
    accountsPayable,
    accruedWagesBonus,
    convertibleLoan,
    shortTermDebt,
    totalLiabilities,
    inventoryByType,
  };
}

/**
 * Calculate Cash Flow Statement for the quarter
 */
function calculateCashFlowStatement(
  quarter: number,
  income: IncomeStatement,
  prevBalance: BalanceSheet,
  newBalance: BalanceSheet,
  inputs: TeamInputs
): CashFlowStatement {
  const depreciationAmortization = prevBalance.ppe * 0.05; // 5% depreciation
  const provisionForLosses = -income.netRevenue * 0.005; // 0.5% provision
  const changeInAR = prevBalance.accountsReceivable - newBalance.accountsReceivable;
  const changeInInventory = prevBalance.inventory - newBalance.inventory;
  const changeInAP = newBalance.accountsPayable - prevBalance.accountsPayable;
  const warrantyExpenses = -income.warrantLiability;
  const interestPaid = -income.interestExpense;
  const incomeTaxesPaid = -income.incomeTaxExpense;

  const netCashFromOperations = income.ebit + depreciationAmortization + provisionForLosses +
    changeInAR + changeInInventory + changeInAP + warrantyExpenses + interestPaid + incomeTaxesPaid;

  const borrowing = inputs.debtRequested * 1000000;
  const loanRepayment = -(inputs.debtPaidOff * 1000000);
  
  // Forced repayments
  let forcedRepayment = 0;
  if (quarter === 5) forcedRepayment -= prevBalance.convertibleLoan;
  if (quarter === 8) forcedRepayment -= prevBalance.shortTermDebt;

  const netCashFromFinancing = borrowing + loanRepayment + forcedRepayment;
  const netCashIncrease = netCashFromOperations + netCashFromFinancing;
  const cashAtEndOfQuarter = newBalance.cash;

  return {
    quarter,
    ebit: income.ebit,
    depreciationAmortization,
    provisionForLosses,
    changeInAR,
    changeInInventory,
    changeInAP,
    warrantyExpenses,
    interestPaid,
    incomeTaxesPaid,
    netCashFromOperations,
    borrowing,
    loanRepayment,
    netCashFromFinancing,
    netCashIncrease,
    cashAtEndOfQuarter,
  };
}

/**
 * Calculate final leaderboard rankings
 * Weights: 30% profit, 25% market share, 25% growth, 20% cash
 */
export function calculateWinner(teams: TeamState[]): string {
  const scores = teams.map(team => {
    const q8Income = team.incomeStatements[7]; // Q8 is index 7
    const q1Units = team.incomeStatements[0]?.unitsSold.total || 1;
    const q8Units = q8Income?.unitsSold.total || 0;
    const growth = ((q8Units - q1Units) / q1Units) * 100;
    
    // Market share: team's Q8 revenue / total Q8 revenue
    const totalQ8Revenue = teams.reduce((sum, t) => sum + (t.incomeStatements[7]?.netRevenue || 0), 0);
    const marketShare = totalQ8Revenue > 0 ? (q8Income?.netRevenue || 0) / totalQ8Revenue * 100 : 0;
    
    const cash = team.balanceSheets[7]?.cash || 0;
    
    // Normalize and weight
    const profitScore = team.cumulativeProfit * 0.3;
    const marketShareScore = marketShare * 1000000 * 0.25; // Scale up for comparison
    const growthScore = growth * 100000 * 0.25;
    const cashScore = cash * 0.2;
    
    return {
      teamId: team.teamId,
      totalScore: profitScore + marketShareScore + growthScore + cashScore,
    };
  });

  scores.sort((a, b) => b.totalScore - a.totalScore);
  return scores[0].teamId;
}
/**
 * Check if a team has gone bankrupt (cash < 0)
 */
export function checkBankruptcy(teamState: TeamState): boolean {
  const latestBalance = teamState.balanceSheets[teamState.balanceSheets.length - 1];
  
  if (latestBalance.cash < 0) {
    console.log(`💀 ${teamState.companyName} has gone BANKRUPT in Q${teamState.quarter}`);
    return true;
  }
  
  return false;
}

/**
 * Calculate estimated payroll commitments for next quarter
 * Based on current inputs and last quarter's revenue
 */
export function calculatePayrollCommitment(
  inputs: TeamInputs,
  lastRevenue: number,
  hasFactory2: boolean
): number {
  // Direct labor based on shifts
  let directLaborCost = 3750000; // 2 shifts base
  if (inputs.productionShifts === 1) directLaborCost = 1875000;
  if (inputs.productionShifts === 3) directLaborCost = 5625000;
  if (hasFactory2) directLaborCost *= 2; // Double if 2 factories

  // R&D, Selling, G&A costs (estimated from last quarter's revenue)
  const rdCosts = lastRevenue * 0.02;
  const sellingCosts = inputs.salesHeadcount * 20000;
  let gaCosts = lastRevenue * 0.11;
  if (hasFactory2) gaCosts *= 1.2;

  // Payroll = Direct Labor + 0.8 * (R&D + Selling + G&A)
  const payroll = directLaborCost + 0.8 * (rdCosts + sellingCosts + gaCosts);
  
  return payroll;
}