// client/src/components/Tabs/ClientPipeline.tsx
// Displays won clients and pipeline (replaces MarketInventory)

import { TeamState, WonClient, SERVICE_LINE_INFO, CLIENT_TYPE_INFO } from '../../types';

interface ClientPipelineProps {
  teamState: TeamState;
}

export default function ClientPipeline({ teamState }: ClientPipelineProps) {
  const clients = teamState.clients;
  
  // Group clients by quarter
  const clientsByQuarter = clients.reduce((acc, client) => {
    const quarter = client.wonInQuarter;
    if (!acc[quarter]) acc[quarter] = [];
    acc[quarter].push(client);
    return acc;
  }, {} as Record<number, WonClient[]>);

  // Group clients by service line
  const clientsByService = clients.reduce((acc, client) => {
    const service = client.serviceLine;
    if (!acc[service]) acc[service] = [];
    acc[service].push(client);
    return acc;
  }, {} as Record<string, WonClient[]>);

  // Group clients by type
  const clientsByType = clients.reduce((acc, client) => {
    const type = client.clientType;
    if (!acc[type]) acc[type] = [];
    acc[type].push(client);
    return acc;
  }, {} as Record<string, WonClient[]>);

  // Calculate totals
  const totalRevenue = clients.reduce((sum, c) => sum + c.revenue, 0);
  const totalBudget = clients.reduce((sum, c) => sum + c.budget, 0);
  const avgDiscount = clients.length > 0 
    ? clients.reduce((sum, c) => sum + c.discount, 0) / clients.length 
    : 0;

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-4">
      <h2 className="text-lg font-bold mb-4 text-center">Client Pipeline</h2>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard
          label="Total Clients"
          value={clients.length.toString()}
          icon="🏢"
          color="text-cyan-400"
        />
        <StatCard
          label="Total Revenue"
          value={`$${(totalRevenue / 1000).toFixed(0)}k`}
          icon="💰"
          color="text-green-400"
        />
        <StatCard
          label="Contract Value"
          value={`$${(totalBudget / 1000).toFixed(0)}k`}
          icon="📝"
          color="text-blue-400"
        />
        <StatCard
          label="Avg Discount"
          value={`${avgDiscount.toFixed(1)}%`}
          icon="🏷️"
          color="text-orange-400"
        />
      </div>

      {/* Service Line Breakdown */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">By Service Line</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {(['brand', 'digital', 'social', 'content'] as const).map(service => {
            const serviceClients = clientsByService[service] || [];
            const serviceRevenue = serviceClients.reduce((sum, c) => sum + c.revenue, 0);
            const info = SERVICE_LINE_INFO[service];
            
            return (
              <ServiceCard
                key={service}
                icon={info.icon}
                name={info.name}
                count={serviceClients.length}
                revenue={serviceRevenue}
                percentage={totalRevenue > 0 ? (serviceRevenue / totalRevenue) * 100 : 0}
              />
            );
          })}
        </div>
      </div>

      {/* Client Type Breakdown */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">By Client Type</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {(['enterprise', 'midmarket', 'startup', 'nonprofit'] as const).map(type => {
            const typeClients = clientsByType[type] || [];
            const typeRevenue = typeClients.reduce((sum, c) => sum + c.revenue, 0);
            const info = CLIENT_TYPE_INFO[type];
            
            return (
              <ClientTypeCard
                key={type}
                icon={info.icon}
                name={info.name}
                count={typeClients.length}
                revenue={typeRevenue}
              />
            );
          })}
        </div>
      </div>

      {/* Client List */}
      <div>
        <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">All Clients</h3>
        
        {clients.length === 0 ? (
          <div className="text-center py-8 text-white/50">
            <span className="text-4xl mb-2 block">🎯</span>
            <p>No clients won yet.</p>
            <p className="text-sm">Start pitching to build your pipeline!</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/20">
                  <th className="text-left py-2 px-2 text-white/70 font-medium">Client</th>
                  <th className="text-left py-2 px-2 text-white/70 font-medium">Type</th>
                  <th className="text-left py-2 px-2 text-white/70 font-medium">Service</th>
                  <th className="text-right py-2 px-2 text-white/70 font-medium">Budget</th>
                  <th className="text-right py-2 px-2 text-white/70 font-medium">Discount</th>
                  <th className="text-right py-2 px-2 text-white/70 font-medium">Revenue</th>
                  <th className="text-center py-2 px-2 text-white/70 font-medium">Complexity</th>
                  <th className="text-center py-2 px-2 text-white/70 font-medium">Quarter</th>
                </tr>
              </thead>
              <tbody>
                {[...clients].reverse().map((client, idx) => {
                  const serviceInfo = SERVICE_LINE_INFO[client.serviceLine];
                  const typeInfo = CLIENT_TYPE_INFO[client.clientType];
                  
                  return (
                    <tr 
                      key={`${client.opportunityId}-${idx}`}
                      className="border-b border-white/10 hover:bg-white/5"
                    >
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2">
                          <span>{typeInfo.icon}</span>
                          <span className="font-medium">{client.clientName}</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-white/70">{typeInfo.name}</td>
                      <td className="py-2 px-2">
                        <span className="flex items-center gap-1">
                          <span>{serviceInfo.icon}</span>
                          <span className="text-white/70">{serviceInfo.name}</span>
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right text-blue-400">
                        ${(client.budget / 1000).toFixed(0)}k
                      </td>
                      <td className="py-2 px-2 text-right text-orange-400">
                        {client.discount}%
                      </td>
                      <td className="py-2 px-2 text-right text-green-400 font-medium">
                        ${(client.revenue / 1000).toFixed(0)}k
                      </td>
                      <td className="py-2 px-2 text-center">
                        <ComplexityBadge complexity={client.complexity} />
                      </td>
                      <td className="py-2 px-2 text-center text-white/50">
                        Q{client.wonInQuarter}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quarterly Breakdown */}
      {clients.length > 0 && (
        <div className="mt-6 pt-4 border-t border-white/10">
          <h3 className="text-sm font-semibold mb-3 text-white/70 uppercase tracking-wide">Wins by Quarter</h3>
          <div className="flex gap-2 flex-wrap">
            {Object.entries(clientsByQuarter)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([quarter, quarterClients]) => (
                <div 
                  key={quarter}
                  className="bg-white/5 rounded-lg px-3 py-2 text-center"
                >
                  <div className="text-xs text-white/50">Q{quarter}</div>
                  <div className="text-lg font-bold text-cyan-400">{quarterClients.length}</div>
                  <div className="text-xs text-green-400">
                    ${(quarterClients.reduce((sum, c) => sum + c.revenue, 0) / 1000).toFixed(0)}k
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface StatCardProps {
  label: string;
  value: string;
  icon: string;
  color: string;
}

function StatCard({ label, value, icon, color }: StatCardProps) {
  return (
    <div className="bg-white/5 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">{icon}</span>
        <span className="text-xs text-white/60">{label}</span>
      </div>
      <div className={`text-xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

interface ServiceCardProps {
  icon: string;
  name: string;
  count: number;
  revenue: number;
  percentage: number;
}

function ServiceCard({ icon, name, count, revenue, percentage }: ServiceCardProps) {
  return (
    <div className="bg-white/5 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">{icon}</span>
        <span className="text-sm font-medium">{name}</span>
      </div>
      <div className="flex justify-between items-end">
        <div>
          <div className="text-lg font-bold text-cyan-400">{count}</div>
          <div className="text-xs text-white/50">clients</div>
        </div>
        <div className="text-right">
          <div className="text-sm font-medium text-green-400">
            ${(revenue / 1000).toFixed(0)}k
          </div>
          <div className="text-xs text-white/50">{percentage.toFixed(0)}%</div>
        </div>
      </div>
    </div>
  );
}

interface ClientTypeCardProps {
  icon: string;
  name: string;
  count: number;
  revenue: number;
}

function ClientTypeCard({ icon, name, count, revenue }: ClientTypeCardProps) {
  return (
    <div className="bg-white/5 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">{icon}</span>
        <span className="text-sm font-medium">{name}</span>
      </div>
      <div className="flex justify-between items-end">
        <div className="text-lg font-bold text-cyan-400">{count}</div>
        <div className="text-sm font-medium text-green-400">
          ${(revenue / 1000).toFixed(0)}k
        </div>
      </div>
    </div>
  );
}

interface ComplexityBadgeProps {
  complexity: 'low' | 'medium' | 'high';
}

function ComplexityBadge({ complexity }: ComplexityBadgeProps) {
  const styles = {
    low: 'bg-green-500/20 text-green-400',
    medium: 'bg-yellow-500/20 text-yellow-400',
    high: 'bg-red-500/20 text-red-400',
  };

  const labels = {
    low: 'Low',
    medium: 'Med',
    high: 'High',
  };

  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[complexity]}`}>
      {labels[complexity]}
    </span>
  );
}