// ============= client/src/components/Tabs/CashFlow.tsx =============

import { CashFlowStatement } from '../../types';

const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <tr className={bold ? 'font-bold' : ''}>
    <td className="py-1">{label}</td>
    <td className="text-right">{value}</td>
  </tr>
);

interface CashFlowTabProps {
  statement: CashFlowStatement;
}

export default function CashFlowTab({ statement }: CashFlowTabProps) {
  const fmt = (val: number) => `$${(val / 1000000).toFixed(2)}M`;

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold">Q{statement.quarter} Cash Flow Statement</h3>
      
      <table className="w-full text-sm">
        <tbody>
          <tr><td colSpan={2} className="font-bold text-lg pb-2">Operating Activities</td></tr>
          
          <Row label="EBIT" value={fmt(statement.ebit)} />
          <Row label="Depreciation" value={fmt(statement.depreciationAmortization)} />
          <Row label="Provision for Losses" value={fmt(statement.provisionForLosses)} />
          <Row label="Change in A/R" value={fmt(statement.changeInAR)} />
          <Row label="Change in Inventory" value={fmt(statement.changeInInventory)} />
          <Row label="Change in A/P" value={fmt(statement.changeInAP)} />
          <Row label="Warranty Expenses" value={fmt(statement.warrantyExpenses)} />
          <Row label="Interest Paid" value={fmt(statement.interestPaid)} />
          <Row label="Taxes Paid" value={fmt(statement.incomeTaxesPaid)} />
          
          <Row label="Net Cash from Operations" value={fmt(statement.netCashFromOperations)} bold />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          <tr><td colSpan={2} className="font-bold text-lg pb-2">Financing Activities</td></tr>
          
          <Row label="Borrowing" value={fmt(statement.borrowing)} />
          <Row label="Loan Repayment" value={fmt(statement.loanRepayment)} />
          
          <Row label="Net Cash from Financing" value={fmt(statement.netCashFromFinancing)} bold />
          
          <tr><td colSpan={2} className="h-4"></td></tr>
          
          <Row label="Net Cash Increase" value={fmt(statement.netCashIncrease)} bold />
          <Row label="Cash at End of Quarter" value={fmt(statement.cashAtEndOfQuarter)} bold highlight />
        </tbody>
      </table>
    </div>
  );
}