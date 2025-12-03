// server/src/game/initialState.ts
// Initial financial statements from slide 26

import {
  TeamState,
  TeamInputs,
  IncomeStatement,
  BalanceSheet,
  CashFlowStatement,
  GameLevel,
  BikeType,
} from '../types';
import { SeededRandom } from '../utils/randomSeed';

/**
 * Create initial team state with Q1 financial statements
 * Based on slide 26 Initial Financial Statements
 */
export function createInitialTeamState(
  teamId: string,
  companyName: string,
  level: GameLevel,
  random: SeededRandom
): TeamState {
  // Initial factory efficiency: random between 73-77%
  const factoryEfficiency = random.nextFloat(0.73, 0.77);

  // Initial inputs (baseline)
  const initialInputs = createInitialInputs(level);

  // Q1 Income Statement (from slide 26)
  const q1Income: IncomeStatement = {
    quarter: 1,
    grossRevenue: 75851850,
    netRevenue: 75851850,
    directMaterialCost: 35500659,
    factory1DirectLaborCost: 3750000,
    factory2DirectLaborCost: 0,
    grossProfit: 36601191,
    grossProfitMargin: 0.48,
    rdExpenses: 1517037,
    sellingCosts: 3413333,
    gaExpenses: 8343704,
    productionEfficiencyExpense: 530963,
    totalOperatingExpenses: 14563555,
    operatingIncome: 22037635,
    operatingMargin: 0.29,
    itExpenses: 1517037,
    warrantLiability: 231248,
    ebit: 20289351,
    interestExpense: 394430,
    incomeTaxExpense: 4869444,
    netIncome: 15025477,
    netIncomeMargin: 0.20,
    unitsSold: {
      mountain: 12333,
      eAssist: 12333,
      carbon: 6167,
      electric: 0,
      total: 30833,
    },
  };

  // Q1 Balance Sheet (from slide 26)
  const q1Balance: BalanceSheet = {
    quarter: 1,
    cash: 15170370,
    accountsReceivable: 3792593,
    inventory: 17750330,
    totalCurrentAssets: 36713292,
    ppe: 611500,
    totalAssets: 37324792,
    accountsPayable: 3413333,
    accruedWagesBonus: 1550704,
    convertibleLoan: 32360755,
    shortTermDebt: 0,
    totalLiabilities: 37324792,
    inventoryByType: {
      mountain: 512,
      eAssist: 189,
      carbon: 22,
      electric: 0,
    },
  };

  // Q1 Cash Flow Statement (from slide 26)
  const q1CashFlow: CashFlowStatement = {
    quarter: 1,
    ebit: 20289351,
    depreciationAmortization: 30575,
    provisionForLosses: -379259,
    changeInAR: -379259,
    changeInInventory: -1775033,
    changeInAP: 341333,
    warrantyExpenses: -231248,
    interestPaid: -394430,
    incomeTaxesPaid: -4869444,
    netCashFromOperations: 12632586,
    borrowing: 0,
    loanRepayment: 0,
    netCashFromFinancing: 0,
    netCashIncrease: 12632586,
    cashAtEndOfQuarter: 27802956,
  };

return {
  teamId,
  companyName,
  quarter: 1,
  level,  // ← ADD THIS LINE HERE
  incomeStatements: [q1Income],
  balanceSheets: [q1Balance],
  cashFlows: [q1CashFlow],
  currentInputs: initialInputs,
  previousInputs: [],
  factoryEfficiency,
  hasFactory2: false,
  hasElectricBike: false,
  cumulativeProfit: q1Income.netIncome,
  cumulativeRevenue: q1Income.netRevenue,
  submittedThisQuarter: false,
  isBankrupt: false,  // ← ADD THIS
  bankruptQuarter: undefined,  // ← ADD THIS
};
}

/**
 * Create initial inputs based on game level
 * Level 1: Mountain bike only
 * Level 2: Mountain + E-Assist
 * Level 3: Mountain + E-Assist + Carbon
 */
function createInitialInputs(level: GameLevel): TeamInputs {
  const bikes = [
    {
      type: 'mountain' as BikeType,
      listPrice: 950,
      discount: 0,
      requestedProduction: 12333,
      cost: 400,
    },
  ];

  if (level >= 2) {
    bikes.push({
      type: 'eAssist' as BikeType,
      listPrice: 1300,
      discount: 0,
      requestedProduction: 12333,
      cost: 600,
    });
  }

  if (level === 3) {
    bikes.push({
      type: 'carbon' as BikeType,
      listPrice: 7800,
      discount: 0,
      requestedProduction: 6167,
      cost: 4000,
    });
  }

  return {
    marketingExpensePercent: 2.1,
    bikes,
    productionEfficiencyInvestment: 0,
    productionShifts: 2,
    newFactoryInvestment: 0,
    salesHeadcount: 43,
    innovationInvestment: 0.5,
    itInvestment: 0.7,
    debtRequested: 0,
    debtPaidOff: 0,
  };
}

/**
 * Create default inputs for a new quarter (copy previous with minor adjustments)
 */
export function createDefaultInputs(previousInputs: TeamInputs): TeamInputs {
  return {
    ...previousInputs,
    productionEfficiencyInvestment: 0,
    newFactoryInvestment: 0,
    debtRequested: 0,
    debtPaidOff: 0,
  };
}
