// ============= client/src/components/Tabs/BalanceSheet.tsx =============

import { BalanceSheet } from '../../types';

const Row = ({ label, value, bold, highlight }: { label: string; value: string; bold?: boolean; highlight?: boolean }) => (
  <tr className={`${bold ? 'font-bold' : ''} ${highlight ? 'bg-blue-900/20' : ''}`}>
    <td className="py-1">{label}</td>
    <td className="text-right">{value}</td>
  </tr>
);

interface BalanceSheetTabProps {
  statement: BalanceSheet;
}

export default function BalanceSheetTab({ statement }: BalanceSheetTabProps) {
  const fmt = (val: number) => `$${(val / 1000000).toFixed(2)}M`;

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold">Q{statement.quarter} Balance Sheet</h3>
      
      <table className="w-full text-sm">
        <tbody>
          <tr><td colSpan={2} className="font-bold text-lg pb-2">Assets</td></tr>
          
          <Row label="Cash" value={fmt(statement.cash)} />
          <Row label="Accounts Receivable" value={fmt(statement.accountsReceivable)} />
          <Row label="Inventory" value={fmt(statement.inventory)} />
          <Row label="Total Current Assets" value={fmt(statement.totalCurrentAssets)} bold />
          
          <tr><td colSpan={2} className="h-2"></td></tr>
          
          <Row label="PP&E" value={fmt(statement.ppe)} />
          <Row label="Total Assets" value={fmt(statement.totalAssets)} bold highlight />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          <tr><td colSpan={2} className="font-bold text-lg pb-2">Liabilities</td></tr>
          
          <Row label="Accounts Payable" value={fmt(statement.accountsPayable)} />
          <Row label="Accrued Wages" value={fmt(statement.accruedWagesBonus)} />
          <Row label="Convertible Loan" value={fmt(statement.convertibleLoan)} />
          <Row label="Short-term Debt" value={fmt(statement.shortTermDebt)} />
          <Row label="Total Liabilities" value={fmt(statement.totalLiabilities)} bold highlight />
        </tbody>
      </table>
    </div>
  );
}