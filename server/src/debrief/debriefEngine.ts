// ============================================================================
// DEBRIEF ENGINE
// Generates contextual facilitator prompts based on team decisions
// ============================================================================

import { 
  DebriefQuestion, 
  TriggerResult, 
  TeamAnalysis, 
  FacilitatorPrompts,
  questionBank 
} from './debriefQuestions';
import { 
  detectTriggers, 
  TeamGameHistory, 
  GameContext 
} from './triggerDetection';

const QUESTIONS_PER_TEAM = 4;
const ALL_TEAMS_QUESTIONS = 3;

/**
 * Main entry point: generates facilitator prompts for all teams
 */
export function generateFacilitatorPrompts(
  teams: TeamGameHistory[],
  gameContext: GameContext
): FacilitatorPrompts {
  
  // Analyze each team
  const teamAnalyses: TeamAnalysis[] = teams.map(team => {
    const triggers = detectTriggers(team, gameContext);
    const firedTriggers = triggers.filter(t => t.fired);
    const suggestedQuestions = selectQuestionsForTeam(firedTriggers, team);
    
    return {
      teamId: team.teamId,
      teamName: team.teamName,
      triggers: triggers.filter(t => t.fired), // Only include fired triggers
      suggestedQuestions
    };
  });

  // Select questions relevant across all teams
  const allTeamsTriggers = aggregateTriggers(teamAnalyses);
  const allTeamsQuestions = selectAllTeamsQuestions(allTeamsTriggers, teamAnalyses);

  // Generate narrative summary
  const gameNarrative = generateGameNarrative(teamAnalyses, gameContext);

  return {
    allTeams: allTeamsQuestions,
    perTeam: teamAnalyses,
    gameNarrative
  };
}

/**
 * Select the most relevant questions for a specific team
 */
function selectQuestionsForTeam(
  triggers: TriggerResult[],
  team: TeamGameHistory
): DebriefQuestion[] {
  
  // Score each question based on trigger matches
  const scoredQuestions = questionBank
    .filter(q => q.scope === 'team')
    .map(question => {
      let score = 0;
      
      // Base score from trigger matches
      for (const trigger of triggers) {
        if (question.triggers.includes(trigger.type)) {
          score += question.priority * trigger.intensity;
        }
      }
      
      // Boost for high-intensity triggers
      const maxIntensity = Math.max(...triggers.map(t => t.intensity), 0);
      if (maxIntensity > 0.7) {
        score *= 1.2;
      }
      
      return { question, score };
    })
    .filter(sq => sq.score > 0)
    .sort((a, b) => b.score - a.score);

  // Take top N questions, ensuring theme diversity
  const selected: DebriefQuestion[] = [];
  const usedThemes = new Set<string>();
  
  for (const sq of scoredQuestions) {
    if (selected.length >= QUESTIONS_PER_TEAM) break;
    
    // Allow max 2 questions per theme for variety
    const themeCount = selected.filter(q => q.theme === sq.question.theme).length;
    if (themeCount < 2) {
      selected.push(sq.question);
      usedThemes.add(sq.question.theme);
    }
  }

  // If we don't have enough questions, add some generic high-priority ones
  if (selected.length < QUESTIONS_PER_TEAM) {
    const fallbacks = questionBank
      .filter(q => q.scope === 'team' && q.triggers.length === 0 && !selected.includes(q))
      .sort((a, b) => b.priority - a.priority);
    
    for (const q of fallbacks) {
      if (selected.length >= QUESTIONS_PER_TEAM) break;
      selected.push(q);
    }
  }

  return selected;
}

/**
 * Aggregate triggers across all teams to find common themes
 */
function aggregateTriggers(analyses: TeamAnalysis[]): Map<string, number> {
  const triggerCounts = new Map<string, number>();
  
  for (const analysis of analyses) {
    for (const trigger of analysis.triggers) {
      const current = triggerCounts.get(trigger.type) || 0;
      triggerCounts.set(trigger.type, current + trigger.intensity);
    }
  }
  
  return triggerCounts;
}

/**
 * Select questions relevant for discussion with all teams
 */
function selectAllTeamsQuestions(
  triggerCounts: Map<string, number>,
  analyses: TeamAnalysis[]
): DebriefQuestion[] {
  
  const scoredQuestions = questionBank
    .filter(q => q.scope === 'all')
    .map(question => {
      let score = question.priority;
      
      // Boost if multiple teams triggered related behaviors
      for (const triggerType of question.triggers) {
        const count = triggerCounts.get(triggerType) || 0;
        if (count >= 2) {
          score += count * 2; // Multiple teams = more interesting for group discussion
        }
      }
      
      // Questions with no triggers are "always relevant"
      if (question.triggers.length === 0) {
        score += 3;
      }
      
      return { question, score };
    })
    .sort((a, b) => b.score - a.score);

  // Select diverse themes
  const selected: DebriefQuestion[] = [];
  const usedThemes = new Set<string>();
  
  for (const sq of scoredQuestions) {
    if (selected.length >= ALL_TEAMS_QUESTIONS) break;
    
    if (!usedThemes.has(sq.question.theme)) {
      selected.push(sq.question);
      usedThemes.add(sq.question.theme);
    }
  }

  return selected;
}

/**
 * Generate a brief narrative summary of key game events
 */
function generateGameNarrative(
  analyses: TeamAnalysis[],
  gameContext: GameContext
): string {
  const narrativeParts: string[] = [];

  // Leadership changes
  const leaderChanges = new Set(gameContext.leaderByQuarter).size;
  if (leaderChanges > 2) {
    narrativeParts.push("Lead changed hands multiple times throughout the game.");
  } else if (leaderChanges === 1) {
    const leader = analyses.find(a => a.teamId === gameContext.leaderByQuarter[0]);
    if (leader) {
      narrativeParts.push(`${leader.teamName} maintained the lead throughout.`);
    }
  }

  // Dramatic events
  const nearBankruptcies = analyses.filter(a => 
    a.triggers.some(t => t.type === 'near_bankruptcy')
  );
  if (nearBankruptcies.length > 0) {
    narrativeParts.push(
      `${nearBankruptcies.map(a => a.teamName).join(' and ')} faced serious financial pressure.`
    );
  }

  const comebacks = analyses.filter(a => 
    a.triggers.some(t => t.type === 'comeback')
  );
  if (comebacks.length > 0) {
    narrativeParts.push(
      `${comebacks.map(a => a.teamName).join(' and ')} staged impressive comebacks.`
    );
  }

  const burnouts = analyses.filter(a => 
    a.triggers.some(t => t.type === 'low_morale' && t.intensity > 0.5)
  );
  if (burnouts.length > 0) {
    narrativeParts.push(
      `${burnouts.map(a => a.teamName).join(' and ')} experienced significant morale challenges.`
    );
  }

  // Strategic contrast
  const aggressive = analyses.filter(a => 
    a.triggers.some(t => t.type === 'aggressive_bidding')
  );
  const selective = analyses.filter(a => 
    a.triggers.some(t => t.type === 'selective_bidding')
  );
  if (aggressive.length > 0 && selective.length > 0) {
    narrativeParts.push(
      "Teams took contrasting approaches to opportunity selection."
    );
  }

  return narrativeParts.join(' ') || 'A competitive game with varied strategies across teams.';
}

// ============================================================================
// QUARTER-BY-QUARTER VARIANT
// For generating questions after each quarter submission
// ============================================================================

export interface QuarterlyPrompts {
  quarter: number;
  perTeam: {
    teamId: string;
    teamName: string;
    keyObservations: string[];
    suggestedQuestions: DebriefQuestion[];
  }[];
  allTeams: DebriefQuestion[];
}

/**
 * Generate prompts after a single quarter (for live facilitation)
 */
export function generateQuarterlyPrompts(
  teams: TeamGameHistory[],
  currentQuarter: number,
  gameContext: GameContext
): QuarterlyPrompts {
  
  const perTeam = teams.map(team => {
    // Get data up to current quarter only
    const quarterData = team.quarters.filter(q => q.quarter <= currentQuarter);
    const partialTeam = { ...team, quarters: quarterData };
    
    const triggers = detectTriggers(partialTeam, gameContext);
    const firedTriggers = triggers.filter(t => t.fired);
    
    // Focus on recent triggers (this quarter)
    const recentTriggers = firedTriggers.filter(t => 
      t.quarters?.includes(currentQuarter) || t.quarters?.length === 0
    );
    
    // Generate observations
    const keyObservations = recentTriggers
      .sort((a, b) => b.intensity - a.intensity)
      .slice(0, 3)
      .map(t => t.context);

    // Select relevant questions
    const questions = selectQuestionsForTeam(recentTriggers, partialTeam);

    return {
      teamId: team.teamId,
      teamName: team.teamName,
      keyObservations,
      suggestedQuestions: questions.slice(0, 3) // Fewer per quarter
    };
  });

  // Aggregate for all-teams questions
  const allTriggers = new Map<string, number>();
  for (const t of perTeam) {
    // This is simplified; in reality you'd aggregate from triggers
  }
  
  const allTeamsQuestions = questionBank
    .filter(q => q.scope === 'all' && q.priority >= 4)
    .slice(0, 2);

  return {
    quarter: currentQuarter,
    perTeam,
    allTeams: allTeamsQuestions
  };
}
