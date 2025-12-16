// server/src/game/opportunities.ts

import { ClientOpportunity, ClientType, ServiceLineType } from '../types';
import { SeededRandom } from '../utils/randomSeed';

const CLIENT_TYPES: { type: ClientType; name: string; budgetRange: [number, number]; icon: string }[] = [
  { type: 'enterprise', name: 'Enterprise', budgetRange: [150000, 400000], icon: '🏢' },
  { type: 'midmarket', name: 'Mid-Market', budgetRange: [50000, 150000], icon: '🏬' },
  { type: 'startup', name: 'Startup', budgetRange: [20000, 60000], icon: '🚀' },
  { type: 'nonprofit', name: 'Non-Profit', budgetRange: [10000, 35000], icon: '💚' },
];

const SERVICE_LINES: { id: ServiceLineType; name: string; icon: string; complexity: 'low' | 'medium' | 'high' }[] = [
  { id: 'brand', name: 'Brand Strategy', icon: '🎯', complexity: 'high' },
  { id: 'digital', name: 'Digital Marketing', icon: '📱', complexity: 'medium' },
  { id: 'social', name: 'Social Media', icon: '💬', complexity: 'low' },
  { id: 'content', name: 'Content Production', icon: '🎬', complexity: 'medium' },
];

export function generateOpportunities(
  quarter: number,
  teamCount: number,
  random: SeededRandom
): ClientOpportunity[] {
  const opportunities: ClientOpportunity[] = [];
  const count = Math.floor(3 + random.nextFloat(0, 3) + quarter * 0.5);
  
  for (let i = 0; i < count; i++) {
    const clientType = CLIENT_TYPES[Math.floor(random.nextFloat(0, CLIENT_TYPES.length))];
    const serviceLine = SERVICE_LINES[Math.floor(random.nextFloat(0, SERVICE_LINES.length))];
    const budget = Math.floor(
      clientType.budgetRange[0] + 
      random.nextFloat(0, 1) * (clientType.budgetRange[1] - clientType.budgetRange[0])
    );
    
    opportunities.push({
      id: `opp_${quarter}_${i}`,
      clientName: `${clientType.name} Client ${String.fromCharCode(65 + i)}`,
      clientType: clientType.type,
      serviceLine: serviceLine.id,
      serviceIcon: serviceLine.icon,
      clientIcon: clientType.icon,
      budget,
      complexity: serviceLine.complexity,
      deadline: random.nextFloat(0, 1) > 0.3 ? 'standard' : 'urgent',
    });
  }
  
  return opportunities;
}