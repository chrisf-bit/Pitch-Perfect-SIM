// ============= client/src/components/Tabs/IncomeStatement.tsx =============

import { IncomeStatement } from '../../types';

// Add this after your imports and before the IncomeStatementTabProps interface
const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <tr className={bold ? 'font-bold' : ''}>
    <td className="py-1">{label}</td>
    <td className="text-right">{value}</td>
  </tr>
);

interface IncomeStatementTabProps {
  statement: IncomeStatement;
}

export default function IncomeStatementTab({ statement }: IncomeStatementTabProps) {
  const fmt = (val: number) => `$${(val / 1000000).toFixed(2)}M`;
  const pct = (val: number) => `${(val * 100).toFixed(1)}%`;

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold">Q{statement.quarter} Income Statement</h3>
      
      <table className="w-full text-sm">
        <tbody className="space-y-1">
          <Row label="Gross Revenue" value={fmt(statement.grossRevenue)} />
          <Row label="Net Revenue" value={fmt(statement.netRevenue)} bold />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          
          <Row label="Direct Material Cost" value={fmt(statement.directMaterialCost)} />
          <Row label="Factory 1 Labor" value={fmt(statement.factory1DirectLaborCost)} />
          {statement.factory2DirectLaborCost > 0 && (
            <Row label="Factory 2 Labor" value={fmt(statement.factory2DirectLaborCost)} />
          )}
          
          <Row label="Gross Profit" value={fmt(statement.grossProfit)} bold />
          <Row label="Gross Margin" value={pct(statement.grossProfitMargin)} />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          
          <Row label="R&D Expenses" value={fmt(statement.rdExpenses)} />
          <Row label="Selling Costs" value={fmt(statement.sellingCosts)} />
          <Row label="G&A Expenses" value={fmt(statement.gaExpenses)} />
          <Row label="Efficiency Investment" value={fmt(statement.productionEfficiencyExpense)} />
          
          <Row label="Operating Income" value={fmt(statement.operatingIncome)} bold />
          <Row label="Operating Margin" value={pct(statement.operatingMargin)} />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          
          <Row label="IT Expenses" value={fmt(statement.itExpenses)} />
          <Row label="Warrant Liability" value={fmt(statement.warrantLiability)} />
          <Row label="EBIT" value={fmt(statement.ebit)} bold />
          
          <Row label="Interest Expense" value={fmt(statement.interestExpense)} />
          <Row label="Tax Expense" value={fmt(statement.incomeTaxExpense)} />
          
          <Row label="Net Income" value={fmt(statement.netIncome)} bold highlight />
          <Row label="Net Margin" value={pct(statement.netIncomeMargin)} />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          
          <Row label="Units Sold" value={statement.unitsSold.total.toLocaleString()} bold />
          <Row label="  Mountain" value={statement.unitsSold.mountain.toLocaleString()} indent />
          <Row label="  E-Assist" value={statement.unitsSold.eAssist.toLocaleString()} indent />
          <Row label="  Carbon" value={statement.unitsSold.carbon.toLocaleString()} indent />
          {statement.unitsSold.electric > 0 && (
            <Row label="  Electric" value={statement.unitsSold.electric.toLocaleString()} indent />
          )}
        </tbody>
      </table>
    </div>
  );
}