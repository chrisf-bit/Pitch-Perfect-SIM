// client/src/components/Dashboard.tsx

import { TeamState } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  teamState: TeamState;
}

export default function Dashboard({ teamState }: DashboardProps) {
  // Prepare data for charts
  const profitData = teamState.incomeStatements.map((stmt) => ({
    quarter: `Q${stmt.quarter}`,
    profit: stmt.netIncome / 1000000,
    margin: stmt.netIncomeMargin * 100,
  }));

  const revenueData = teamState.incomeStatements.map((stmt) => ({
    quarter: `Q${stmt.quarter}`,
    revenue: stmt.netRevenue / 1000000,
  }));

  const unitsData = teamState.incomeStatements.map((stmt) => ({
    quarter: `Q${stmt.quarter}`,
    units: stmt.unitsSold.total,
  }));

  const cashData = teamState.balanceSheets.map((bs) => ({
    quarter: `Q${bs.quarter}`,
    cash: bs.cash / 1000000,
  }));

  const latestIncome = teamState.incomeStatements[teamState.incomeStatements.length - 1];
  const latestBalance = teamState.balanceSheets[teamState.balanceSheets.length - 1];

  return (
    <div className="space-y-2">
      {/* Key Metrics Cards */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-2.5">
        <h3 className="text-sm font-bold mb-2">Key Metrics</h3>
        
        <div className="space-y-1.5">
          <MetricCard
            label="Cumulative Profit"
            value={`$${(teamState.cumulativeProfit / 1000000).toFixed(1)}M`}
            color="text-green-400"
          />
          
          <MetricCard
            label="Cash on Hand"
            value={`$${(latestBalance.cash / 1000000).toFixed(1)}M`}
            color="text-blue-400"
          />
          
          <MetricCard
            label="Profit Margin"
            value={`${(latestIncome.netIncomeMargin * 100).toFixed(1)}%`}
            color="text-purple-400"
          />
          
          <MetricCard
            label="Units Sold"
            value={latestIncome.unitsSold.total.toLocaleString()}
            color="text-yellow-400"
          />
          
          <MetricCard
            label="Factory Efficiency"
            value={`${(teamState.factoryEfficiency * 100).toFixed(1)}%`}
            color="text-orange-400"
          />
          <MetricCard
            label="Remaining Q5 Debt"
            value={`$${(latestBalance.convertibleLoan / 1000000).toFixed(1)}M`}
            color="text-red-400"
          />

          <MetricCard
            label="Remaining Q8 Debt"
            value={`$${(Math.max(0, latestBalance.shortTermDebt) / 1000000).toFixed(1)}M`}
            color="text-orange-400"
          />
        </div>
      </div>

      {/* Profit Trend Chart */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-2.5">
        <h3 className="text-xs font-semibold mb-1 uppercase tracking-wide">Profit Trend</h3>
        <ResponsiveContainer width="100%" height={120}>
          <LineChart data={profitData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="quarter" stroke="#fff" fontSize={10} />
            <YAxis stroke="#fff" fontSize={10} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }}
              labelStyle={{ color: '#fff' }}
            />
            <Line type="monotone" dataKey="profit" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Revenue Trend Chart */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-2.5">
        <h3 className="text-xs font-semibold mb-1 uppercase tracking-wide">Revenue Trend</h3>
        <ResponsiveContainer width="100%" height={120}>
          <LineChart data={revenueData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="quarter" stroke="#fff" fontSize={10} />
            <YAxis stroke="#fff" fontSize={10} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }}
              labelStyle={{ color: '#fff' }}
            />
            <Line type="monotone" dataKey="revenue" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Units Sold Chart */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-2.5">
        <h3 className="text-xs font-semibold mb-1 uppercase tracking-wide">Units Sold</h3>
        <ResponsiveContainer width="100%" height={120}>
          <LineChart data={unitsData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="quarter" stroke="#fff" fontSize={10} />
            <YAxis stroke="#fff" fontSize={10} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }}
              labelStyle={{ color: '#fff' }}
            />
            <Line type="monotone" dataKey="units" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-white/5 rounded p-1.5">
      <div className="text-xs text-white/70">{label}</div>
      <div className={`text-base font-bold ${color}`}>{value}</div>
    </div>
  );
}