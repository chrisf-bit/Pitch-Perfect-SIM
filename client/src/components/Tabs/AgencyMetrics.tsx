// client/src/components/Tabs/AgencyMetrics.tsx
// Displays agency capability metrics history (replaces BalanceSheet)

import { TeamState, AgencyMetrics as AgencyMetricsType } from '../../types';

interface AgencyMetricsProps {
  teamState: TeamState;
}

export default function AgencyMetrics({ teamState }: AgencyMetricsProps) {
  const metrics = teamState.agencyMetrics;
  const latestMetrics = metrics[metrics.length - 1];

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-4">
      <h2 className="text-lg font-bold mb-4 text-center">Agency Metrics</h2>

      {/* Current Status Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatusCard
          label="Cash Position"
          value={`$${(teamState.cash / 1000).toFixed(0)}k`}
          status={teamState.cash > 200000 ? 'good' : teamState.cash > 50000 ? 'warning' : 'danger'}
        />
        <StatusCard
          label="Reputation"
          value={`${teamState.reputation}/100`}
          status={teamState.reputation >= 70 ? 'good' : teamState.reputation >= 40 ? 'warning' : 'danger'}
        />
        <StatusCard
          label="Team Size"
          value={`${teamState.staff} people`}
          status="neutral"
        />
        <StatusCard
          label="Burnout Level"
          value={`${teamState.burnout}%`}
          status={teamState.burnout <= 30 ? 'good' : teamState.burnout <= 60 ? 'warning' : 'danger'}
        />
      </div>

      {/* Capability Levels */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">Capability Levels</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <CapabilityCard
            icon="🔧"
            label="Tech Level"
            value={teamState.techLevel}
            maxValue={5}
            description="Digital tools & automation"
          />
          <CapabilityCard
            icon="📚"
            label="Training"
            value={teamState.trainingLevel}
            maxValue={5}
            description="Team skills & expertise"
          />
          <CapabilityCard
            icon="⚙️"
            label="Process"
            value={teamState.processLevel}
            maxValue={5}
            description="Operational efficiency"
          />
          <CapabilityCard
            icon="📢"
            label="Market Presence"
            value={teamState.marketPresence}
            maxValue={100}
            description="Brand visibility"
          />
        </div>
      </div>

      {/* Historical Table */}
      <div>
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">Quarterly History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/20">
                <th className="text-left py-2 px-2 text-white/70 font-medium">Quarter</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Cash</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Reputation</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Staff</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Burnout</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Tech</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Training</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Process</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Presence</th>
                <th className="text-right py-2 px-2 text-white/70 font-medium">Clients</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m, idx) => (
                <tr 
                  key={m.quarter} 
                  className={`border-b border-white/10 ${idx === metrics.length - 1 ? 'bg-white/5' : ''}`}
                >
                  <td className="py-2 px-2 font-medium">Q{m.quarter}</td>
                  <td className={`py-2 px-2 text-right ${m.cash >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    ${(m.cash / 1000).toFixed(0)}k
                  </td>
                  <td className="py-2 px-2 text-right">
                    <span className={getReputationColor(m.reputation)}>{m.reputation}</span>
                  </td>
                  <td className="py-2 px-2 text-right text-blue-400">{m.staff}</td>
                  <td className="py-2 px-2 text-right">
                    <span className={getBurnoutColor(m.burnout)}>{m.burnout}%</span>
                  </td>
                  <td className="py-2 px-2 text-right text-purple-400">{m.techLevel.toFixed(1)}</td>
                  <td className="py-2 px-2 text-right text-blue-400">{m.trainingLevel.toFixed(1)}</td>
                  <td className="py-2 px-2 text-right text-teal-400">{m.processLevel.toFixed(1)}</td>
                  <td className="py-2 px-2 text-right text-orange-400">{Math.round(m.marketPresence)}</td>
                  <td className="py-2 px-2 text-right text-cyan-400">{m.activeClients}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 pt-4 border-t border-white/10">
        <h4 className="text-xs font-semibold mb-2 text-white/50 uppercase">Understanding the Metrics</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-white/60">
          <div><span className="text-purple-400">Tech Level:</span> Improves digital/social pitch success, reduces burnout with AI tools</div>
          <div><span className="text-blue-400">Training:</span> Improves brand/content pitch success, team capabilities</div>
          <div><span className="text-teal-400">Process:</span> Increases effective capacity, helps with urgent deadlines</div>
          <div><span className="text-orange-400">Market Presence:</span> Improves all pitch win rates, attracts better clients</div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface StatusCardProps {
  label: string;
  value: string;
  status: 'good' | 'warning' | 'danger' | 'neutral';
}

function StatusCard({ label, value, status }: StatusCardProps) {
  const statusColors = {
    good: 'border-green-500/50 bg-green-500/10',
    warning: 'border-yellow-500/50 bg-yellow-500/10',
    danger: 'border-red-500/50 bg-red-500/10',
    neutral: 'border-blue-500/50 bg-blue-500/10',
  };

  const textColors = {
    good: 'text-green-400',
    warning: 'text-yellow-400',
    danger: 'text-red-400',
    neutral: 'text-blue-400',
  };

  return (
    <div className={`rounded-lg border p-3 ${statusColors[status]}`}>
      <div className="text-xs text-white/60 mb-1">{label}</div>
      <div className={`text-xl font-bold ${textColors[status]}`}>{value}</div>
    </div>
  );
}

interface CapabilityCardProps {
  icon: string;
  label: string;
  value: number;
  maxValue: number;
  description: string;
}

function CapabilityCard({ icon, label, value, maxValue, description }: CapabilityCardProps) {
  const percentage = (value / maxValue) * 100;
  const displayValue = maxValue === 5 ? value.toFixed(1) : Math.round(value);

  return (
    <div className="bg-white/5 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">{icon}</span>
        <div>
          <div className="text-sm font-medium">{label}</div>
          <div className="text-xs text-white/50">{description}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, percentage)}%` }}
          />
        </div>
        <span className="text-sm font-bold text-white/90 w-10 text-right">
          {displayValue}
        </span>
      </div>
    </div>
  );
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getReputationColor(reputation: number): string {
  if (reputation >= 70) return 'text-green-400';
  if (reputation >= 40) return 'text-yellow-400';
  return 'text-red-400';
}

function getBurnoutColor(burnout: number): string {
  if (burnout <= 30) return 'text-green-400';
  if (burnout <= 60) return 'text-yellow-400';
  return 'text-red-400';
}