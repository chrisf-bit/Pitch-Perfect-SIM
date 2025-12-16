// ============================================================================
// DEBRIEF QUESTION AUTOMATION SYSTEM
// Generates contextual facilitator questions based on team decisions
// ============================================================================

// --- TYPES ---

export type QuestionTheme = 
  | 'story'           // What happened?
  | 'decision_quality' // Why did you choose it?
  | 'systems_thinking' // Knock-on effects
  | 'team_dynamics'    // How did you work together?
  | 'strategy'         // What worked/didn't?
  | 'lessons'          // What will you take forward?
  | 'capacity'         // Deep dive: burnout/wellbeing
  | 'focus'            // Deep dive: saying no
  | 'investment'       // Deep dive: quick wins vs sustainable
  | 'uncertainty';     // Deep dive: alignment under change

export type TriggerType =
  | 'heavy_discounting'
  | 'aggressive_bidding'
  | 'selective_bidding'
  | 'low_morale'
  | 'morale_recovery'
  | 'early_investment'
  | 'no_investment'
  | 'strategy_pivot'
  | 'consistent_strategy'
  | 'financial_volatility'
  | 'near_bankruptcy'
  | 'strong_growth'
  | 'price_war'
  | 'premium_pricing'
  | 'capacity_crunch'
  | 'underutilization'
  | 'market_leader'
  | 'comeback'
  | 'early_lead_lost';

export interface DebriefQuestion {
  id: string;
  text: string;
  theme: QuestionTheme;
  triggers: TriggerType[];      // Which triggers make this relevant
  priority: number;             // 1-5, higher = more important
  scope: 'team' | 'all';        // Ask one team or all teams
  followUp?: string;            // Optional follow-up prompt
}

export interface TriggerResult {
  type: TriggerType;
  fired: boolean;
  intensity: number;            // 0-1, how strongly this triggered
  context: string;              // Human-readable context for facilitator
  quarters?: number[];          // Which quarters this was observed
}

export interface TeamAnalysis {
  teamId: string;
  teamName: string;
  triggers: TriggerResult[];
  suggestedQuestions: DebriefQuestion[];
}

export interface FacilitatorPrompts {
  allTeams: DebriefQuestion[];  // Questions relevant across all teams
  perTeam: TeamAnalysis[];
  gameNarrative: string;        // Auto-generated summary of key events
}


// --- QUESTION BANK ---

export const questionBank: DebriefQuestion[] = [
  // STORY QUESTIONS
  {
    id: 'story_turning_point',
    text: "What was your biggest turning point in the game?",
    theme: 'story',
    triggers: ['strategy_pivot', 'near_bankruptcy', 'comeback', 'early_lead_lost'],
    priority: 5,
    scope: 'team'
  },
  {
    id: 'story_pressure',
    text: "When did you feel the most pressure? What caused it?",
    theme: 'story',
    triggers: ['low_morale', 'near_bankruptcy', 'capacity_crunch', 'financial_volatility'],
    priority: 4,
    scope: 'team'
  },
  {
    id: 'story_confidence',
    text: "When did things start clicking for your team?",
    theme: 'story',
    triggers: ['strong_growth', 'morale_recovery', 'market_leader'],
    priority: 3,
    scope: 'team'
  },

  // DECISION QUALITY QUESTIONS
  {
    id: 'decision_discount_trap',
    text: "You discounted heavily on several bids. Walk us through that thinking — what were you trying to achieve?",
    theme: 'decision_quality',
    triggers: ['heavy_discounting', 'price_war'],
    priority: 5,
    scope: 'team',
    followUp: "Looking back, did the wins justify the margin sacrifice?"
  },
  {
    id: 'decision_aggressive_bids',
    text: "You bid on most available opportunities. Was that intentional strategy or reactive?",
    theme: 'decision_quality',
    triggers: ['aggressive_bidding', 'capacity_crunch'],
    priority: 5,
    scope: 'team',
    followUp: "What would have helped you be more selective?"
  },
  {
    id: 'decision_selective',
    text: "You were quite selective about which opportunities to pursue. How did you decide what to pass on?",
    theme: 'decision_quality',
    triggers: ['selective_bidding'],
    priority: 4,
    scope: 'team'
  },
  {
    id: 'decision_assumptions',
    text: "What assumptions guided your early decisions? How many held true?",
    theme: 'decision_quality',
    triggers: ['strategy_pivot', 'early_lead_lost', 'financial_volatility'],
    priority: 4,
    scope: 'team'
  },
  {
    id: 'decision_tradeoffs',
    text: "What trade-offs were you consciously making between growth and stability?",
    theme: 'decision_quality',
    triggers: ['aggressive_bidding', 'heavy_discounting', 'early_investment', 'premium_pricing'],
    priority: 4,
    scope: 'all'
  },
  {
    id: 'decision_ignored_data',
    text: "What warning signs did you see but choose to ignore? Why?",
    theme: 'decision_quality',
    triggers: ['low_morale', 'near_bankruptcy', 'capacity_crunch'],
    priority: 5,
    scope: 'team'
  },

  // SYSTEMS THINKING QUESTIONS  
  {
    id: 'systems_delayed_consequences',
    text: "What consequences showed up two or three quarters after the decision that caused them?",
    theme: 'systems_thinking',
    triggers: ['low_morale', 'financial_volatility', 'early_lead_lost'],
    priority: 5,
    scope: 'all'
  },
  {
    id: 'systems_burnout_spiral',
    text: "Your team's morale dropped significantly. Walk us through how that happened and what it affected.",
    theme: 'systems_thinking',
    triggers: ['low_morale', 'capacity_crunch'],
    priority: 5,
    scope: 'team',
    followUp: "At what point did you realize it was becoming a spiral?"
  },
  {
    id: 'systems_investment_compound',
    text: "You invested early in training/R&D. When did you start seeing returns on that?",
    theme: 'systems_thinking',
    triggers: ['early_investment', 'strong_growth'],
    priority: 4,
    scope: 'team'
  },
  {
    id: 'systems_small_big',
    text: "Where did a small decision create a surprisingly big effect later?",
    theme: 'systems_thinking',
    triggers: ['financial_volatility', 'near_bankruptcy', 'comeback'],
    priority: 4,
    scope: 'all'
  },
  {
    id: 'systems_root_cause',
    text: "Which problems were symptoms rather than root causes?",
    theme: 'systems_thinking',
    triggers: ['low_morale', 'financial_volatility', 'capacity_crunch'],
    priority: 4,
    scope: 'all'
  },

  // STRATEGY QUESTIONS
  {
    id: 'strategy_premium',
    text: "You maintained premium pricing. How did you justify that to yourselves when competitors were undercutting?",
    theme: 'strategy',
    triggers: ['premium_pricing'],
    priority: 4,
    scope: 'team'
  },
  {
    id: 'strategy_no_invest',
    text: "You didn't invest much in training or R&D. Was that intentional? What was the thinking?",
    theme: 'strategy',
    triggers: ['no_investment'],
    priority: 4,
    scope: 'team',
    followUp: "If you played again, would you change that?"
  },
  {
    id: 'strategy_comeback',
    text: "You recovered from a difficult position. What changed?",
    theme: 'strategy',
    triggers: ['comeback', 'morale_recovery'],
    priority: 5,
    scope: 'team'
  },
  {
    id: 'strategy_lost_lead',
    text: "You had an early lead but it slipped. What happened?",
    theme: 'strategy',
    triggers: ['early_lead_lost'],
    priority: 5,
    scope: 'team'
  },
  {
    id: 'strategy_repeat',
    text: "What would you definitely do again if you played tomorrow?",
    theme: 'strategy',
    triggers: ['strong_growth', 'market_leader', 'consistent_strategy'],
    priority: 4,
    scope: 'all'
  },
  {
    id: 'strategy_never_again',
    text: "What would you never do again?",
    theme: 'strategy',
    triggers: ['near_bankruptcy', 'low_morale', 'heavy_discounting', 'early_lead_lost'],
    priority: 4,
    scope: 'all'
  },

  // CROSS-TEAM / COMPARISON
  {
    id: 'compare_different_approach',
    text: "Looking at other teams, where did you see a fundamentally different approach that made you think?",
    theme: 'strategy',
    triggers: ['market_leader', 'premium_pricing', 'selective_bidding', 'aggressive_bidding'],
    priority: 3,
    scope: 'all'
  },
  {
    id: 'compare_risk',
    text: "Which team took the biggest risks? How did that play out?",
    theme: 'strategy',
    triggers: ['aggressive_bidding', 'heavy_discounting', 'near_bankruptcy'],
    priority: 3,
    scope: 'all'
  },

  // DEEP DIVES
  {
    id: 'deep_burnout_real',
    text: "How do you spot early burnout signals in real life — before it becomes a crisis?",
    theme: 'capacity',
    triggers: ['low_morale', 'capacity_crunch'],
    priority: 3,
    scope: 'all'
  },
  {
    id: 'deep_saying_no',
    text: "In your real work, what does it take to say 'no' to work that isn't right?",
    theme: 'focus',
    triggers: ['selective_bidding', 'aggressive_bidding'],
    priority: 3,
    scope: 'all'
  },
  {
    id: 'deep_quick_vs_sustainable',
    text: "How do you balance quick wins versus sustainable growth in your actual business?",
    theme: 'investment',
    triggers: ['early_investment', 'no_investment', 'heavy_discounting'],
    priority: 3,
    scope: 'all'
  },

  // LESSONS
  {
    id: 'lesson_mirror',
    text: "Where does this simulation mirror dynamics you see in your real work?",
    theme: 'lessons',
    triggers: [],  // Always relevant
    priority: 5,
    scope: 'all'
  },
  {
    id: 'lesson_personal',
    text: "What leadership lesson emerged for you personally?",
    theme: 'lessons',
    triggers: [],
    priority: 5,
    scope: 'all'
  },
  {
    id: 'lesson_monday',
    text: "What will your team do differently on Monday?",
    theme: 'lessons',
    triggers: [],
    priority: 4,
    scope: 'all'
  }
];
