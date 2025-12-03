// server/src/game/notifications.ts
// Generate notifications for teams based on events and game state

import { TeamState, Notification, GameEvent } from '../types';

/**
 * Generate notifications for the team based on events and milestones
 */
export function generateNotifications(
  team: TeamState,
  events: GameEvent[]
): Notification[] {
  const notifications: Notification[] = [];
  const quarter = team.quarter;

  // Check for active events this quarter
  const activeEvents = events.filter(e => e.active && e.quarter === quarter);
  
  activeEvents.forEach(event => {
    switch (event.type) {
      case 'laborStrike':
        notifications.push({
          id: `labor-strike-q${quarter}`,
          quarter,
          type: 'warning',
          title: '⚠️ Labor Strike!',
          message: `Production capacity reduced by 50% this quarter due to labor disputes.`,
        });
        break;
      
      case 'materialPriceIncrease':
        notifications.push({
          id: `material-spike-q${quarter}`,
          quarter,
          type: 'warning',
          title: '📈 Material Costs Spike!',
          message: `Raw material costs have increased by 20% this quarter.`,
        });
        break;
      
      case 'demandSpike':
        notifications.push({
          id: `demand-spike-q${quarter}`,
          quarter,
          type: 'success',
          title: '🚀 Demand Surge!',
          message: `Market demand has increased by 20%! Capitalize on this opportunity.`,
        });
        break;
    }
  });

  // Milestone notifications
  if (team.hasElectricBike && !team.previousInputs.some(p => 
    p.bikes.some(b => b.type === 'electric')
  )) {
    notifications.push({
      id: `electric-unlock-q${quarter}`,
      quarter,
      type: 'success',
      title: '⚡ Innovation Breakthrough!',
      message: `Your R&D investment has paid off! Full Electric bikes are now available for production.`,
    });
  }

  if (team.hasFactory2 && quarter <= 4) {
    notifications.push({
      id: `factory2-q${quarter}`,
      quarter,
      type: 'success',
      title: '🏭 Factory 2 Online!',
      message: `Your new factory is operational, doubling your production capacity!`,
    });
  }

  // Debt covenant warnings
  if (quarter === 5 && team.balanceSheets[team.balanceSheets.length - 1].convertibleLoan > 0) {
    notifications.push({
      id: `q5-covenant-q${quarter}`,
      quarter,
      type: 'warning',
      title: '💰 Q5 Debt Covenant',
      message: `Remaining Q5 debt will be automatically cleared at the start of Q6.`,
    });
  }

  if (quarter === 8 && team.balanceSheets[team.balanceSheets.length - 1].shortTermDebt > 0) {
    notifications.push({
      id: `q8-covenant-q${quarter}`,
      quarter,
      type: 'warning',
      title: '💰 Q8 Debt Covenant',
      message: `All remaining debt must be paid off by the end of this quarter.`,
    });
  }

  return notifications;
}