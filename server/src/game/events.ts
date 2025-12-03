// server/src/game/events.ts
// Random events system from slide 15

import { GameEvent, GameConfig, EventType, GameLevel } from '../types';
import { SeededRandom } from '../utils/randomSeed';

/**
 * Check and trigger random events for the quarter
 * Slide 15: Events occur in Q4-Q6 with level-based probabilities
 */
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

  // Only check for new events in Q4-Q6
  if (quarter < 4 || quarter > 6) {
    return newEvents;
  }

  // Labor Strike (Q4 in level 1, Q4 in level 2, Q4-Q5 in level 3)
  if (config.events.laborStrike.enabled) {
    const shouldTrigger = checkEventTrigger(
      'laborStrike',
      quarter,
      config.level,
      config.events.laborStrike.probability,
      newEvents,
      random
    );

    if (shouldTrigger) {
      newEvents.push({
        type: 'laborStrike',
        quarter,
        duration: config.level === 3 ? 2 : 1,
        impact: 0.5, // 50% reduction in production
        active: true,
      });
    }
  }

  // Raw Material Price Increase (Q5 in levels 1-2, Q4-Q5 in level 3)
  if (config.events.materialPriceIncrease.enabled) {
    const shouldTrigger = checkEventTrigger(
      'materialPriceIncrease',
      quarter,
      config.level,
      config.events.materialPriceIncrease.probability,
      newEvents,
      random
    );

    if (shouldTrigger) {
      newEvents.push({
        type: 'materialPriceIncrease',
        quarter,
        duration: config.level === 3 ? 2 : 1,
        impact: 0.2, // 20% increase in unit cost
        active: true,
      });
    }
  }

  // Demand Spike (Q6 in all levels, but remaining quarters in level 3)
  if (config.events.demandSpike.enabled && quarter === 6) {
    const shouldTrigger = checkEventTrigger(
      'demandSpike',
      quarter,
      config.level,
      config.events.demandSpike.probability,
      newEvents,
      random
    );

    if (shouldTrigger) {
      newEvents.push({
        type: 'demandSpike',
        quarter,
        duration: config.level === 3 ? 3 : 1, // Remaining quarters in level 3
        impact: 0.2, // 20% increase in demand
        active: true,
      });
    }
  }

  return newEvents;
}

/**
 * Check if an event should trigger based on level, quarter, and probability
 */
function checkEventTrigger(
  eventType: EventType,
  quarter: number,
  level: GameLevel,
  probability: number,
  existingEvents: GameEvent[],
  random: SeededRandom
): boolean {
  // Don't trigger if event already exists
  if (existingEvents.some(e => e.type === eventType)) {
    return false;
  }

  // Check quarter windows by event type
  let inWindow = false;
  
  switch (eventType) {
    case 'laborStrike':
      if (level === 1 || level === 2) {
        inWindow = quarter === 4;
      } else {
        inWindow = quarter === 4 || quarter === 5;
      }
      break;
    
    case 'materialPriceIncrease':
      if (level === 1 || level === 2) {
        inWindow = quarter === 5;
      } else {
        inWindow = quarter === 4 || quarter === 5;
      }
      break;
    
    case 'demandSpike':
      inWindow = quarter === 6;
      break;
  }

  if (!inWindow) return false;

  // Roll for probability
  return random.nextFloat(0, 1) < probability;
}

/**
 * Get event configuration based on game level
 * Slide 15: Level 1 (10%), Level 2 (20%), Level 3 (30%)
 */
export function getEventConfig(level: GameLevel): {
  laborStrike: { enabled: boolean; probability: number };
  materialPriceIncrease: { enabled: boolean; probability: number };
  demandSpike: { enabled: boolean; probability: number };
} {
  const probabilities = {
    1: 0.10,
    2: 0.20,
    3: 0.30,
  };

  const probability = probabilities[level];

  return {
    laborStrike: { enabled: true, probability },
    materialPriceIncrease: { enabled: true, probability },
    demandSpike: { enabled: true, probability },
  };
}