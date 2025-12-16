// server/src/game/notifications.ts
// Generate notifications for agencies based on events and game state

import { TeamState, Notification, GameEvent, QuarterlyResults } from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Generate notifications for the agency based on events, performance, and milestones
 */
export function generateNotifications(
  team: TeamState,
  events: GameEvent[]
): Notification[] {
  const notifications: Notification[] = [];
  const quarter = team.quarter;
  const latestResult = team.quarterlyResults[team.quarterlyResults.length - 1];
  const latestMetrics = team.agencyMetrics[team.agencyMetrics.length - 1];
  const prevMetrics = team.agencyMetrics[team.agencyMetrics.length - 2];

  if (!latestResult) return notifications;

  // ==========================================================================
  // FINANCIAL NOTIFICATIONS
  // ==========================================================================

  // Profit/Loss
  if (latestResult.profit > 0) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '💰 Profitable Quarter',
      message: `Net profit of $${(latestResult.profit / 1000).toFixed(0)}k this quarter.`,
      timestamp: Date.now(),
    });
  } else if (latestResult.profit < 0) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'warning',
      title: '📉 Loss This Quarter',
      message: `Net loss of $${Math.abs(latestResult.profit / 1000).toFixed(0)}k. Review your costs and pricing.`,
      timestamp: Date.now(),
    });
  }

  // Low cash warning
  if (team.cash < 50000 && team.cash > 0) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'warning',
      title: '⚠️ Low Cash Reserves',
      message: `Cash at $${(team.cash / 1000).toFixed(0)}k. Watch your spending to avoid bankruptcy.`,
      timestamp: Date.now(),
    });
  } else if (team.cash < 100000 && team.cash >= 50000) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '💵 Cash Getting Tight',
      message: `Cash reserves at $${(team.cash / 1000).toFixed(0)}k. Consider conserving resources.`,
      timestamp: Date.now(),
    });
  }

  // ==========================================================================
  // CLIENT NOTIFICATIONS
  // ==========================================================================

  // Clients won
  if (latestResult.clientsWon > 0) {
    const wonRevenue = team.clients
      .filter(c => c.wonInQuarter === quarter)
      .reduce((sum, c) => sum + c.revenue, 0);
    
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '🎯 New Clients Won!',
      message: `Won ${latestResult.clientsWon} client${latestResult.clientsWon > 1 ? 's' : ''} worth $${(wonRevenue / 1000).toFixed(0)}k in revenue.`,
      timestamp: Date.now(),
    });
  }

  // Pitches lost
  if (latestResult.clientsLost > 0) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '❌ Pitches Lost',
      message: `Lost ${latestResult.clientsLost} pitch${latestResult.clientsLost > 1 ? 'es' : ''} to competitors. Consider improving your win factors.`,
      timestamp: Date.now(),
    });
  }

  // No pitches submitted
  if (latestResult.clientsWon === 0 && latestResult.clientsLost === 0) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '📋 No Pitches This Quarter',
      message: `You didn't pitch for any clients. New business is key to growth!`,
      timestamp: Date.now(),
    });
  }

  // ==========================================================================
  // CAPACITY & UTILIZATION NOTIFICATIONS
  // ==========================================================================

  // Severely overworked
  if (latestResult.utilizationRate > 1.3) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'error',
      title: '🔥 Team Severely Overworked',
      message: `Utilization at ${Math.round(latestResult.utilizationRate * 100)}%! Quality and morale are suffering.`,
      timestamp: Date.now(),
    });
  } else if (latestResult.utilizationRate > 1.1) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'warning',
      title: '⚠️ Team Overworked',
      message: `Utilization at ${Math.round(latestResult.utilizationRate * 100)}%. Consider hiring or using freelancers.`,
      timestamp: Date.now(),
    });
  } else if (latestResult.utilizationRate < 0.5 && team.staff > 5) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '📉 Low Utilization',
      message: `Team only ${Math.round(latestResult.utilizationRate * 100)}% utilized. Win more work or consider downsizing.`,
      timestamp: Date.now(),
    });
  }

  // ==========================================================================
  // BURNOUT NOTIFICATIONS
  // ==========================================================================

  if (team.burnout >= 80) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'error',
      title: '🔥 Critical Burnout!',
      message: `Team burnout at ${team.burnout}%! Immediate action required - invest in wellbeing or reduce workload.`,
      timestamp: Date.now(),
    });
  } else if (team.burnout >= 60) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'warning',
      title: '😰 High Burnout',
      message: `Team burnout at ${team.burnout}%. This is affecting pitch success and quality.`,
      timestamp: Date.now(),
    });
  } else if (team.burnout <= 20 && prevMetrics && prevMetrics.burnout > 30) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '😊 Team Wellbeing Improved',
      message: `Burnout reduced to ${team.burnout}%. Your team is feeling energized!`,
      timestamp: Date.now(),
    });
  }

  // ==========================================================================
  // REPUTATION NOTIFICATIONS
  // ==========================================================================

  // Reputation milestone - reached elite status
  if (team.reputation >= 80 && prevMetrics && prevMetrics.reputation < 80) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '⭐ Elite Agency Status!',
      message: `Reputation reached ${team.reputation}! You're now considered a top-tier agency.`,
      timestamp: Date.now(),
    });
  }

  // Reputation dropped significantly
  if (prevMetrics && team.reputation < prevMetrics.reputation - 10) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'warning',
      title: '📉 Reputation Declined',
      message: `Reputation dropped from ${prevMetrics.reputation} to ${team.reputation}. Focus on quality delivery.`,
      timestamp: Date.now(),
    });
  }

  // Low reputation warning
  if (team.reputation < 30) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'warning',
      title: '⚠️ Reputation Crisis',
      message: `Reputation at ${team.reputation}. This severely impacts your ability to win clients.`,
      timestamp: Date.now(),
    });
  }

  // ==========================================================================
  // CAPABILITY MILESTONES
  // ==========================================================================

  // Tech level milestone
  if (team.techLevel >= 4 && prevMetrics && prevMetrics.techLevel < 4) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '🔧 Tech Excellence',
      message: `Tech level reached ${team.techLevel.toFixed(1)}! Your digital capabilities are industry-leading.`,
      timestamp: Date.now(),
    });
  }

  // Training level milestone
  if (team.trainingLevel >= 4 && prevMetrics && prevMetrics.trainingLevel < 4) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '📚 Training Excellence',
      message: `Training level reached ${team.trainingLevel.toFixed(1)}! Your team's skills are exceptional.`,
      timestamp: Date.now(),
    });
  }

  // Market presence milestone
  if (team.marketPresence >= 70 && prevMetrics && prevMetrics.marketPresence < 70) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'success',
      title: '📢 Strong Market Presence',
      message: `Market presence at ${Math.round(team.marketPresence)}! You're well-known in the industry.`,
      timestamp: Date.now(),
    });
  }

  // ==========================================================================
  // EVENT NOTIFICATIONS
  // ==========================================================================

  const activeEvents = events.filter(e => e.active && e.quarter === quarter);
  
  activeEvents.forEach(event => {
    switch (event.type) {
      case 'talentPoaching':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'warning',
          title: '🎯 Talent Poaching Alert',
          message: `Competitors are recruiting your team. Staff costs increased by 15% this quarter.`,
          timestamp: Date.now(),
        });
        break;
      
      case 'viralTrend':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'success',
          title: '📈 Viral Trend Opportunity',
          message: `A viral trend is driving demand for social campaigns. Social pitches get +15% win chance!`,
          timestamp: Date.now(),
        });
        break;
      
      case 'budgetCuts':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'warning',
          title: '✂️ Industry Budget Cuts',
          message: `Economic uncertainty is tightening client budgets. All pitch win chances reduced by 8%.`,
          timestamp: Date.now(),
        });
        break;

      case 'aiTools':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'info',
          title: '🤖 AI Tools Available',
          message: `New AI tools are transforming the industry. Agencies with Tech Level 3+ benefit from reduced burnout.`,
          timestamp: Date.now(),
        });
        break;

      case 'industryAward':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'success',
          title: '🏆 Award Season',
          message: `Industry award season! High-reputation agencies get +10 reputation and improved pitch success.`,
          timestamp: Date.now(),
        });
        break;

      case 'keyDeparture':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'warning',
          title: '👋 Key Staff Departure',
          message: `A senior team member has left for a competitor. Burnout increased and reputation affected.`,
          timestamp: Date.now(),
        });
        break;

      case 'referralSurge':
        notifications.push({
          id: uuidv4(),
          quarter,
          type: 'success',
          title: '🤝 Referral Surge',
          message: `Happy clients are spreading the word! All pitch win chances increased by 10%.`,
          timestamp: Date.now(),
        });
        break;
    }
  });

  // ==========================================================================
  // STRATEGIC TIPS
  // ==========================================================================

  // Early game tip
  if (quarter === 2) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '💡 Strategic Tip',
      message: `Consider investing in tools and training early to improve your competitive position.`,
      timestamp: Date.now(),
    });
  }

  // Mid game tip
  if (quarter === 4 && team.staff < 10) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '💡 Growth Opportunity',
      message: `Mid-game is a good time to expand your team if you have the cash reserves.`,
      timestamp: Date.now(),
    });
  }

  // End game warning
  if (quarter === 7) {
    notifications.push({
      id: uuidv4(),
      quarter,
      type: 'info',
      title: '🏁 Final Stretch',
      message: `Only 2 quarters left! Final scores consider profit, reputation, clients, cash, and team wellbeing.`,
      timestamp: Date.now(),
    });
  }

  return notifications;
}

/**
 * Generate a summary notification for end of quarter
 */
export function generateQuarterSummary(
  team: TeamState,
  result: QuarterlyResults
): Notification {
  const profitStr = result.profit >= 0 
    ? `+$${(result.profit / 1000).toFixed(0)}k profit`
    : `-$${Math.abs(result.profit / 1000).toFixed(0)}k loss`;
  
  const clientStr = result.clientsWon > 0 
    ? `${result.clientsWon} new client${result.clientsWon > 1 ? 's' : ''}`
    : 'no new clients';

  return {
    id: uuidv4(),
    quarter: team.quarter,
    type: result.profit >= 0 ? 'success' : 'warning',
    title: `📊 Q${team.quarter} Summary`,
    message: `${profitStr}, ${clientStr}, ${Math.round(result.utilizationRate * 100)}% utilization.`,
    timestamp: Date.now(),
  };
}

/**
 * Check if team should receive bankruptcy warning
 */
export function checkBankruptcyWarning(team: TeamState): Notification | null {
  const estimatedCosts = team.staff * 30000; // Rough quarterly cost estimate
  
  if (team.cash < estimatedCosts && team.cash > 0) {
    return {
      id: uuidv4(),
      quarter: team.quarter,
      type: 'error',
      title: '⚠️ Bankruptcy Risk',
      message: `Cash ($${(team.cash / 1000).toFixed(0)}k) may not cover next quarter's costs (~$${(estimatedCosts / 1000).toFixed(0)}k). Reduce spending or win more business!`,
      timestamp: Date.now(),
    };
  }
  
  return null;
}
