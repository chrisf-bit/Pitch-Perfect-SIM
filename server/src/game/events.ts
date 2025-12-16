// server/src/game/events.ts

import { GameEvent, GameConfig, EventType, GameLevel } from '../types';
import { SeededRandom } from '../utils/randomSeed';

const EVENTS: { 
  type: EventType; 
  name: string; 
  description: string; 
  chance: number;
}[] = [
  { type: 'talentPoaching', name: 'Talent Poaching', description: 'A competitor is aggressively recruiting your team.', chance: 0.15 },
  { type: 'viralTrend', name: 'Viral Trend', description: 'A viral trend creates sudden demand for social campaigns.', chance: 0.12 },
  { type: 'budgetCuts', name: 'Budget Cuts', description: 'Economic uncertainty causes clients to reduce budgets.', chance: 0.10 },
  { type: 'aiTools', name: 'AI Tools Launch', description: 'New AI tools boost productivity for tech-invested agencies.', chance: 0.08 },
  { type: 'industryAward', name: 'Industry Award', description: 'Your recent work gains industry recognition.', chance: 0.10 },
  { type: 'keyDeparture', name: 'Key Staff Departure', description: 'A senior team member leaves for a competitor.', chance: 0.12 },
  { type: 'referralSurge', name: 'Referral Surge', description: 'Happy clients are referring new business your way.', chance: 0.15 },
];

export function processRandomEvents(
  quarter: number,
  config: GameConfig,
  activeEvents: GameEvent[],
  random: SeededRandom
): GameEvent[] {
  const newEvents: GameEvent[] = [...activeEvents];
  
  // Deactivate expired events
  newEvents.forEach(event => {
    if (event.active && quarter > event.quarter + event.duration - 1) {
      event.active = false;
    }
  });
  
  // Check for new events (Q2+)
  if (quarter < 2) return newEvents;
  
  EVENTS.forEach(eventDef => {
    if (random.nextFloat(0, 1) < eventDef.chance) {
      // Don't duplicate active events
      if (!newEvents.some(e => e.type === eventDef.type && e.active)) {
        newEvents.push({
          type: eventDef.type,
          quarter,
          duration: 1,
          impact: eventDef.type,
          active: true,
        });
      }
    }
  });
  
  return newEvents;
}