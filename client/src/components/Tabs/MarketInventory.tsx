

interface MarketInventoryTabProps {
  teamState: any;
}

const Row = ({ label, value, bold }: { label: string; value: string | number; bold?: boolean }) => (
  <tr className={bold ? 'font-bold' : ''}>
    <td className="py-1">{label}</td>
    <td className="text-right">{value}</td>
  </tr>
);

export default function MarketInventoryTab({ teamState }: MarketInventoryTabProps) {
  const latestIncome = teamState.incomeStatements[teamState.incomeStatements.length - 1];
  const latestBalance = teamState.balanceSheets[teamState.balanceSheets.length - 1];
  
  const unitsSold = latestIncome?.unitsSold || {};
  const inventory = latestBalance?.inventoryByType || {};

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold mb-4">Q{teamState.quarter} Market & Inventory</h3>
        
        {/* Units Sold */}
        <div className="mb-6">
          <h4 className="text-lg font-semibold mb-2">Units Sold This Quarter</h4>
          <table className="w-full text-sm">
            <tbody>
              <Row label="Mountain Bikes" value={unitsSold.mountain?.toLocaleString() || 0} />
              <Row label="E-Assist Bikes" value={unitsSold.eAssist?.toLocaleString() || 0} />
              <Row label="Carbon Racer Bikes" value={unitsSold.carbon?.toLocaleString() || 0} />
              {unitsSold.electric > 0 && (
                <Row label="Electric Bikes" value={unitsSold.electric?.toLocaleString() || 0} />
              )}
              <Row label="Total Units Sold" value={unitsSold.total?.toLocaleString() || 0} bold />
            </tbody>
          </table>
        </div>

        {/* Inventory */}
        <div>
          <h4 className="text-lg font-semibold mb-2">Current Inventory</h4>
          <table className="w-full text-sm">
            <tbody>
              <Row label="Mountain Bikes" value={inventory.mountain?.toLocaleString() || 0} />
              <Row label="E-Assist Bikes" value={inventory.eAssist?.toLocaleString() || 0} />
              <Row label="Carbon Racer Bikes" value={inventory.carbon?.toLocaleString() || 0} />
              {inventory.electric > 0 && (
                <Row label="Electric Bikes" value={inventory.electric?.toLocaleString() || 0} />
              )}
              <Row 
                label="Total Inventory Units" 
                value={(
                  (inventory.mountain || 0) + 
                  (inventory.eAssist || 0) + 
                  (inventory.carbon || 0) + 
                  (inventory.electric || 0)
                ).toLocaleString()} 
                bold 
              />
            </tbody>
          </table>
        </div>

        <div className="mt-4 p-3 bg-blue-900/20 rounded text-sm">
          <p className="text-white/70">
            💡 <strong>Tip:</strong> Inventory accumulates when you produce more bikes than demand. 
            You can sell from inventory in future quarters if demand exceeds production.
          </p>
        </div>
      </div>
    </div>
  );
}
