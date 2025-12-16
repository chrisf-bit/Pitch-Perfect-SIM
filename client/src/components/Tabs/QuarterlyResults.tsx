// client/src/components/Tabs/QuarterlyResults.tsx
// Displays quarterly financial results (replaces IncomeStatement)

import { TeamState, QuarterlyResults as QuarterlyResultsType } from '../../types';

interface QuarterlyResultsProps {
  teamState: TeamState;
}

export default function QuarterlyResults({ teamState }: QuarterlyResultsProps) {
  const results = teamState.quarterlyResults;
  const latestResult = results[results.length - 1];
  const prevResult = results[results.length - 2];

  // Calculate totals
  const totalRevenue = results.reduce((sum, r) => sum + r.revenue, 0);
  const totalCosts = results.reduce((sum, r) => sum + r.costs, 0);
  const totalProfit = results.reduce((sum, r) => sum + r.profit, 0);
  const totalClientsWon = results.reduce((sum, r) => sum + r.clientsWon, 0);

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-4">
      <h2 className="text-lg font-bold mb-4 text-center">Quarterly Results</h2>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <SummaryCard
          label="Total Revenue"
          value={`$${(totalRevenue / 1000).toFixed(0)}k`}
          color="text-blue-400"
        />
        <SummaryCard
          label="Total Costs"
          value={`$${(totalCosts / 1000).toFixed(0)}k`}
          color="text-orange-400"
        />
        <SummaryCard
          label="Net Profit"
          value={`$${(totalProfit / 1000).toFixed(0)}k`}
          color={totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}
        />
        <SummaryCard
          label="Clients Won"
          value={totalClientsWon.toString()}
          color="text-cyan-400"
        />
      </div>

      {/* Latest Quarter Breakdown */}
      {latestResult && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">
            Q{latestResult.quarter} Breakdown
          </h3>
          <div className="bg-white/5 rounded-lg p-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <ResultRow label="Revenue" value={latestResult.revenue} isPositive />
                <ResultRow label="Costs" value={-latestResult.costs} />
                <div className="border-t border-white/20 my-2" />
                <ResultRow 
                  label="Net Profit" 
                  value={latestResult.profit} 
                  isTotal 
                  isPositive={latestResult.profit >= 0}
                />
              </div>
              <div>
                <div className="space-y-2">
                  <MetricRow 
                    label="Clients Won" 
                    value={latestResult.clientsWon.toString()}
                    icon="🎯"
                  />
                  <MetricRow 
                    label="Pitches Lost" 
                    value={latestResult.clientsLost.toString()}
                    icon="❌"
                  />
                  <MetricRow 
                    label="Hours Delivered" 
                    value={latestResult.hoursDelivered.toLocaleString()}
                    icon="⏱️"
                  />
                  <MetricRow 
                    label="Utilization" 
                    value={`${Math.round(latestResult.utilizationRate * 100)}%`}
                    icon={getUtilizationIcon(latestResult.utilizationRate)}
                    highlight={latestResult.utilizationRate > 1.0}
                  />
                </div>
              </div>
            </div>

            {/* Quarter-over-Quarter Change */}
            {prevResult && (
              <div className="mt-4 pt-4 border-t border-white/10">
                <div className="text-xs text-white/50 mb-2">vs Previous Quarter</div>
                <div className="grid grid-cols-3 gap-4">
                  <ChangeIndicator
                    label="Revenue"
                    current={latestResult.revenue}
                    previous={prevResult.revenue}
                  />
                  <ChangeIndicator
                    label="Profit"
                    current={latestResult.profit}
                    previous={prevResult.profit}
                  />
                  <ChangeIndicator
                    label="Clients"
                    current={latestResult.clientsWon}
                    previous={prevResult.clientsWon}
                    isCount
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Historical Table */}
      <div>
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">Quarterly History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/20">
                <th className="text-left py-2 px-2 text-white/70 font-medium">Quarter</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Revenue</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Costs</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Profit</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Margin</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Won</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Lost</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Hours</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Util %</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r, idx) => {
                const margin = r.revenue > 0 ? (r.profit / r.revenue) * 100 : 0;
                return (
                  <tr 
                    key={r.quarter} 
                    className={`border-b border-white/10 ${idx === results.length - 1 ? 'bg-white/5' : ''}`}
                  >
                    <td className="py-2 px-2 font-medium">Q{r.quarter}</td>
                    <td className="py-2 px-2 text-right text-blue-400">
                      ${(r.revenue / 1000).toFixed(0)}k
                    </td>
                    <td className="py-2 px-2 text-right text-orange-400">
                      ${(r.costs / 1000).toFixed(0)}k
                    </td>
                    <td className={`py-2 px-2 text-right font-medium ${r.profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      ${(r.profit / 1000).toFixed(0)}k
                    </td>
                    <td className={`py-2 px-2 text-right ${margin >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {margin.toFixed(0)}%
                    </td>
                    <td className="py-2 px-2 text-right text-cyan-400">{r.clientsWon}</td>
                    <td className="py-2 px-2 text-right text-white/50">{r.clientsLost}</td>
                    <td className="py-2 px-2 text-right text-white/70">{r.hoursDelivered.toLocaleString()}</td>
                    <td className={`py-2 px-2 text-right ${getUtilizationColor(r.utilizationRate)}`}>
                      {Math.round(r.utilizationRate * 100)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-white/30 font-bold">
                <td className="py-2 px-2">Total</td>
                <td className="py-2 px-2 text-right text-blue-400">${(totalRevenue / 1000).toFixed(0)}k</td>
                <td className="py-2 px-2 text-right text-orange-400">${(totalCosts / 1000).toFixed(0)}k</td>
                <td className={`py-2 px-2 text-right ${totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  ${(totalProfit / 1000).toFixed(0)}k
                </td>
                <td className={`py-2 px-2 text-right ${totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(0) : 0}%
                </td>
                <td className="py-2 px-2 text-right text-cyan-400">{totalClientsWon}</td>
                <td className="py-2 px-2 text-right text-white/50">
                  {results.reduce((sum, r) => sum + r.clientsLost, 0)}
                </td>
                <td className="py-2 px-2 text-right text-white/70">
                  {results.reduce((sum, r) => sum + r.hoursDelivered, 0).toLocaleString()}
                </td>
                <td className="py-2 px-2 text-right text-white/50">—</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Win Rate */}
      <div className="mt-4 pt-4 border-t border-white/10">
        <div className="flex justify-between items-center">
          <span className="text-sm text-white/70">Overall Pitch Win Rate</span>
          <span className="text-lg font-bold text-cyan-400">
            {calculateWinRate(results)}%
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface SummaryCardProps {
  label: string;
  value: string;
  color: string;
}

function SummaryCard({ label, value, color }: SummaryCardProps) {
  return (
    <div className="bg-white/5 rounded-lg p-3 text-center">
      <div className="text-xs text-white/60 mb-1">{label}</div>
      <div className={`text-xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

interface ResultRowProps {
  label: string;
  value: number;
  isTotal?: boolean;
  isPositive?: boolean;
}

function ResultRow({ label, value, isTotal, isPositive }: ResultRowProps) {
  const formattedValue = `$${(Math.abs(value) / 1000).toFixed(0)}k`;
  const sign = value >= 0 ? '' : '-';
  
  return (
    <div className={`flex justify-between py-1 ${isTotal ? 'font-bold text-base' : 'text-sm'}`}>
      <span className="text-white/70">{label}</span>
      <span className={isPositive !== undefined 
        ? (isPositive ? 'text-green-400' : 'text-red-400')
        : (value >= 0 ? 'text-green-400' : 'text-red-400')
      }>
        {sign}{formattedValue}
      </span>
    </div>
  );
}

interface MetricRowProps {
  label: string;
  value: string;
  icon: string;
  highlight?: boolean;
}

function MetricRow({ label, value, icon, highlight }: MetricRowProps) {
  return (
    <div className={`flex items-center justify-between py-1 px-2 rounded ${highlight ? 'bg-yellow-500/20' : ''}`}>
      <span className="text-sm text-white/70 flex items-center gap-2">
        <span>{icon}</span>
        {label}
      </span>
      <span className={`text-sm font-medium ${highlight ? 'text-yellow-400' : 'text-white'}`}>
        {value}
      </span>
    </div>
  );
}

interface ChangeIndicatorProps {
  label: string;
  current: number;
  previous: number;
  isCount?: boolean;
}

function ChangeIndicator({ label, current, previous, isCount }: ChangeIndicatorProps) {
  const change = current - previous;
  const percentChange = previous !== 0 ? ((change / Math.abs(previous)) * 100) : 0;
  const isPositive = change > 0;
  const isNeutral = change === 0;

  return (
    <div className="text-center">
      <div className="text-xs text-white/50 mb-1">{label}</div>
      <div className={`text-sm font-medium ${isNeutral ? 'text-white/50' : isPositive ? 'text-green-400' : 'text-red-400'}`}>
        {isNeutral ? '—' : (
          <>
            {isPositive ? '↑' : '↓'} 
            {isCount 
              ? Math.abs(change)
              : `${Math.abs(percentChange).toFixed(0)}%`
            }
          </>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getUtilizationIcon(rate: number): string {
  if (rate <= 0.5) return '📉';
  if (rate <= 0.8) return '📊';
  if (rate <= 1.0) return '✅';
  if (rate <= 1.2) return '⚠️';
  return '🔥';
}

function getUtilizationColor(rate: number): string {
  if (rate <= 0.5) return 'text-yellow-400';
  if (rate <= 0.8) return 'text-blue-400';
  if (rate <= 1.0) return 'text-green-400';
  if (rate <= 1.2) return 'text-yellow-400';
  return 'text-red-400';
}

function calculateWinRate(results: QuarterlyResultsType[]): number {
  const totalWon = results.reduce((sum, r) => sum + r.clientsWon, 0);
  const totalPitched = results.reduce((sum, r) => sum + r.clientsWon + r.clientsLost, 0);
  if (totalPitched === 0) return 0;
  return Math.round((totalWon / totalPitched) * 100);
}