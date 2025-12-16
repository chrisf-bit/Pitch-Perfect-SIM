// client/src/components/Dashboard.tsx
// Agency metrics dashboard with key performance indicators and trend charts

import { TeamState } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

interface DashboardProps {
  teamState: TeamState;
}

export default function Dashboard({ teamState }: DashboardProps) {
  // Prepare data for charts
  const profitData = teamState.quarterlyResults.map((result) => ({
    quarter: `Q${result.quarter}`,
    profit: result.profit / 1000,
    revenue: result.revenue / 1000,
    costs: result.costs / 1000,
  }));

  const metricsData = teamState.agencyMetrics.map((metrics) => ({
    quarter: `Q${metrics.quarter}`,
    reputation: metrics.reputation,
    burnout: metrics.burnout,
    marketPresence: metrics.marketPresence,
  }));

  const capacityData = teamState.quarterlyResults.map((result, index) => ({
    quarter: `Q${result.quarter}`,
    utilization: Math.round(result.utilizationRate * 100),
    clientsWon: result.clientsWon,
    hoursDelivered: result.hoursDelivered,
  }));

  const cashData = teamState.agencyMetrics.map((metrics) => ({
    quarter: `Q${metrics.quarter}`,
    cash: metrics.cash / 1000,
  }));

  // Get latest metrics
  const latestResult = teamState.quarterlyResults[teamState.quarterlyResults.length - 1];
  const latestMetrics = teamState.agencyMetrics[teamState.agencyMetrics.length - 1];

  // Calculate trends
  const prevResult = teamState.quarterlyResults[teamState.quarterlyResults.length - 2];
  const profitTrend = prevResult ? latestResult.profit - prevResult.profit : 0;
  const revenueTrend = prevResult ? latestResult.revenue - prevResult.revenue : 0;

  return (
    <div className="space-y-3">
      {/* Key Metrics Cards */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
        <h3 className="text-sm font-bold mb-2">Agency Health</h3>
        
        <div className="grid grid-cols-2 gap-2">
          <MetricCard
            label="Cash"
            value={`$${(teamState.cash / 1000).toFixed(0)}k`}
            trend={profitTrend > 0 ? 'up' : profitTrend < 0 ? 'down' : 'neutral'}
            color={teamState.cash > 200000 ? 'text-green-400' : teamState.cash > 50000 ? 'text-yellow-400' : 'text-red-400'}
          />
          
          <MetricCard
            label="Reputation"
            value={`${teamState.reputation}/100`}
            icon={getReputationIcon(teamState.reputation)}
            color={teamState.reputation >= 70 ? 'text-green-400' : teamState.reputation >= 40 ? 'text-yellow-400' : 'text-red-400'}
          />
          
          <MetricCard
            label="Staff"
            value={teamState.staff.toString()}
            subtext={`${(teamState.staff * 400).toLocaleString()} hrs capacity`}
            color="text-blue-400"
          />
          
          <MetricCard
            label="Burnout"
            value={`${teamState.burnout}%`}
            icon={getBurnoutIcon(teamState.burnout)}
            color={teamState.burnout <= 30 ? 'text-green-400' : teamState.burnout <= 60 ? 'text-yellow-400' : 'text-red-400'}
          />
        </div>
      </div>

      {/* Capability Levels */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
        <h3 className="text-sm font-bold mb-2">Capabilities</h3>
        
        <div className="space-y-2">
          <CapabilityBar 
            label="Tech Level" 
            value={teamState.techLevel} 
            maxValue={5}
            icon="🔧"
            color="bg-purple-500"
          />
          <CapabilityBar 
            label="Training" 
            value={teamState.trainingLevel} 
            maxValue={5}
            icon="📚"
            color="bg-blue-500"
          />
          <CapabilityBar 
            label="Process" 
            value={teamState.processLevel} 
            maxValue={5}
            icon="⚙️"
            color="bg-teal-500"
          />
          <CapabilityBar 
            label="Market Presence" 
            value={teamState.marketPresence} 
            maxValue={100}
            icon="📢"
            color="bg-orange-500"
          />
        </div>
      </div>

      {/* Business Performance */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
        <h3 className="text-sm font-bold mb-2">Business Performance</h3>
        
        <div className="grid grid-cols-2 gap-2 mb-3">
          <MetricCard
            label="Total Clients"
            value={teamState.clients.length.toString()}
            color="text-cyan-400"
          />
          <MetricCard
            label="Cumulative Profit"
            value={`$${(teamState.cumulativeProfit / 1000).toFixed(0)}k`}
            color={teamState.cumulativeProfit >= 0 ? 'text-green-400' : 'text-red-400'}
          />
          <MetricCard
            label="This Quarter"
            value={`$${(latestResult?.profit / 1000 || 0).toFixed(0)}k`}
            subtext={latestResult?.profit >= 0 ? 'profit' : 'loss'}
            color={latestResult?.profit >= 0 ? 'text-green-400' : 'text-red-400'}
          />
          <MetricCard
            label="Utilization"
            value={`${Math.round((latestResult?.utilizationRate || 0) * 100)}%`}
            icon={getUtilizationIcon(latestResult?.utilizationRate || 0)}
            color={getUtilizationColor(latestResult?.utilizationRate || 0)}
          />
        </div>
      </div>

      {/* Profit Trend Chart */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
        <h3 className="text-xs font-semibold mb-1 uppercase tracking-wide">Profit & Revenue Trend ($k)</h3>
        <ResponsiveContainer width="100%" height={120}>
          <AreaChart data={profitData}>
            <defs>
              <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
              <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="quarter" stroke="#fff" fontSize={10} />
            <YAxis stroke="#fff" fontSize={10} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }}
              labelStyle={{ color: '#fff' }}
              formatter={(value: number) => [`$${value.toFixed(0)}k`, '']}
            />
            <Area type="monotone" dataKey="revenue" stroke="#3b82f6" fill="url(#revenueGradient)" strokeWidth={2} />
            <Area type="monotone" dataKey="profit" stroke="#10b981" fill="url(#profitGradient)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
        <div className="flex justify-center gap-4 mt-1">
          <span className="text-xs text-blue-400">● Revenue</span>
          <span className="text-xs text-green-400">● Profit</span>
        </div>
      </div>

      {/* Health Metrics Chart */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
        <h3 className="text-xs font-semibold mb-1 uppercase tracking-wide">Reputation vs Burnout</h3>
        <ResponsiveContainer width="100%" height={100}>
          <LineChart data={metricsData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="quarter" stroke="#fff" fontSize={10} />
            <YAxis stroke="#fff" fontSize={10} domain={[0, 100]} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }}
              labelStyle={{ color: '#fff' }}
            />
            <Line type="monotone" dataKey="reputation" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} name="Reputation" />
            <Line type="monotone" dataKey="burnout" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} name="Burnout" />
          </LineChart>
        </ResponsiveContainer>
        <div className="flex justify-center gap-4 mt-1">
          <span className="text-xs text-yellow-400">● Reputation</span>
          <span className="text-xs text-red-400">● Burnout</span>
        </div>
      </div>

      {/* Utilization Chart */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
        <h3 className="text-xs font-semibold mb-1 uppercase tracking-wide">Utilization Rate (%)</h3>
        <ResponsiveContainer width="100%" height={100}>
          <AreaChart data={capacityData}>
            <defs>
              <linearGradient id="utilizationGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="quarter" stroke="#fff" fontSize={10} />
            <YAxis stroke="#fff" fontSize={10} domain={[0, 150]} />
            <Tooltip 
              contentStyle={{ backgroundColor: 'rgba(0,0,0,0.8)', border: 'none', borderRadius: '8px' }}
              labelStyle={{ color: '#fff' }}
              formatter={(value: number) => [`${value}%`, 'Utilization']}
            />
            {/* Reference line at 100% */}
            <Area type="monotone" dataKey="utilization" stroke="#8b5cf6" fill="url(#utilizationGradient)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
        <div className="text-center mt-1">
          <span className="text-xs text-white/50">Target: 80-100% | Over 100% = burnout risk</span>
        </div>
      </div>

      {/* Recent Clients */}
      {teamState.clients.length > 0 && (
        <div className="bg-white/10 backdrop-blur-md rounded-lg p-3">
          <h3 className="text-xs font-semibold mb-2 uppercase tracking-wide">Recent Clients Won</h3>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {teamState.clients.slice(-5).reverse().map((client, idx) => (
              <div key={idx} className="flex justify-between items-center text-xs bg-white/5 rounded px-2 py-1">
                <div className="flex items-center gap-2">
                  <span>{getServiceIcon(client.serviceLine)}</span>
                  <span className="text-white/90">{client.clientName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-green-400">${(client.revenue / 1000).toFixed(0)}k</span>
                  <span className="text-white/50">Q{client.wonInQuarter}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface MetricCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon?: string;
  trend?: 'up' | 'down' | 'neutral';
  color: string;
}

function MetricCard({ label, value, subtext, icon, trend, color }: MetricCardProps) {
  return (
    <div className="bg-white/5 rounded p-2">
      <div className="flex justify-between items-start">
        <div className="text-xs text-white/70">{label}</div>
        {icon && <span className="text-sm">{icon}</span>}
        {trend && (
          <span className={`text-xs ${trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-white/50'}`}>
            {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'}
          </span>
        )}
      </div>
      <div className={`text-lg font-bold ${color}`}>{value}</div>
      {subtext && <div className="text-xs text-white/50">{subtext}</div>}
    </div>
  );
}

interface CapabilityBarProps {
  label: string;
  value: number;
  maxValue: number;
  icon: string;
  color: string;
}

function CapabilityBar({ label, value, maxValue, icon, color }: CapabilityBarProps) {
  const percentage = (value / maxValue) * 100;
  
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm w-5">{icon}</span>
      <div className="flex-1">
        <div className="flex justify-between text-xs mb-0.5">
          <span className="text-white/70">{label}</span>
          <span className="text-white/90">{maxValue === 5 ? value.toFixed(1) : Math.round(value)}</span>
        </div>
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div 
            className={`h-full ${color} rounded-full transition-all duration-500`}
            style={{ width: `${Math.min(100, percentage)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getReputationIcon(reputation: number): string {
  if (reputation >= 80) return '⭐';
  if (reputation >= 60) return '👍';
  if (reputation >= 40) return '😐';
  return '⚠️';
}

function getBurnoutIcon(burnout: number): string {
  if (burnout <= 20) return '😊';
  if (burnout <= 40) return '🙂';
  if (burnout <= 60) return '😓';
  if (burnout <= 80) return '😰';
  return '🔥';
}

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

function getServiceIcon(serviceLine: string): string {
  const icons: Record<string, string> = {
    brand: '🎯',
    digital: '📱',
    social: '💬',
    content: '🎬',
  };
  return icons[serviceLine] || '📋';
}