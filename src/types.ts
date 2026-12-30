export type DomainCode = 'A' | 'B' | 'C' | 'D';

export type CategoryId =
  | 'tool'
  | 'plant'
  | 'animal'
  | 'human'
  | 'weather'
  | 'earth'
  | 'space'
  | 'matter'
  | 'energy'
  | 'phenomenon';

export type Difficulty = 'basic' | 'standard' | 'advanced';

export type QuestionType =
  | 'NAME'
  | 'FUNCTION'
  | 'USE'
  | 'FEATURE'
  | 'PHENOMENON'
  | 'COMPARE';

export type CpuLevel = 'beginner' | 'intermediate' | 'advanced';

export type BattleMode = 'cpu' | '2p';

export type RoundCount = 1 | 3 | 5;

export type MasteryState = 'undiscovered' | 'discovered' | 'learning' | 'mastered';

export type ScreenId =
  | 'title'
  | 'setup'
  | 'battle'
  | 'roundResult'
  | 'finalResult'
  | 'encyclopedia'
  | 'review'
  | 'reviewBattle'
  | 'print';

export interface QuestionData {
  id: string;
  type: QuestionType;
  text: string;
  textRuby: string;
  answer: string;
  difficulty: Difficulty;
}

export interface CardData {
  id: string;
  cardNo?: number;
  series?: 1 | 2 | 3 | 4 | 5;
  name: string;
  nameRuby: string;
  reading: string;
  grades: number[];
  domains: DomainCode[];
  categories: CategoryId[];
  units: string[];
  image: string;
  explanation: string;
  explanationRuby: string;
  function: string;
  howTo: string;
  safety: string;
  difficulty: Difficulty;
  relatedIds: string[];
  questions: QuestionData[];
}

export interface FilterCriteria {
  grade: number | 'all';
  domain: DomainCode | 'all';
  category: CategoryId | 'all';
  difficulty: Difficulty | 'all';
}

export interface CardProgress {
  discovered: boolean;
  correctCount: number;
  wrongCount: number;
  masteredQuestionTypes: QuestionType[];
  correctQuestionIds: string[];
  wrongQuestionIds: string[];
  lastAttemptDate: string | null;
  favorite: boolean;
}

export interface MatchRecord {
  date: string;
  mode: BattleMode;
  cpuLevel?: CpuLevel;
  maxRounds: RoundCount;
  p1Score: number;
  p2Score: number;
  winner: 'p1' | 'p2' | 'draw';
}

export interface SaveSettings {
  muted: boolean;
  lastFilters: FilterCriteria;
  lastMode: BattleMode;
  lastCpuLevel: CpuLevel;
  lastRounds: RoundCount;
}

export interface SaveData {
  schemaVersion: number;
  cards: Record<string, CardProgress>;
  recentQuestionIds: string[];
  battleRecords: {
    totalMatches: number;
    wins: number;
    losses: number;
    draws: number;
    highScore: number;
    recentMatches: MatchRecord[];
  };
  settings: SaveSettings;
}

export interface RoundSummaryItem {
  cardId: string;
  questionId: string;
  winner: 'p1' | 'p2' | 'none';
  newlyDiscovered: boolean;
}

export interface BattleState {
  mode: BattleMode;
  cpuLevel: CpuLevel;
  isReviewMode: boolean;
  round: number;
  maxRounds: number;
  questionIndex: number;
  questionsPerRound: number;
  boardCardIds: string[];
  roundQuestions: QuestionData[];
  currentQuestion: QuestionData | null;
  p1Score: number;
  p2Score: number;
  p1RoundScore: number;
  p2RoundScore: number;
  p1Streak: number;
  p2Streak: number;
  p1LockedOut: boolean;
  p2LockedOut: boolean;
  questionResolved: boolean;
  questionElapsedMs: number;
  cpuPlannedDelayMs: number;
  cpuPlannedCardId: string | null;
  cpuActed: boolean;
  lastFeedback: {
    outcome: 'p1_correct' | 'p2_correct' | 'p1_wrong' | 'p2_wrong' | 'both_wrong' | 'cpu_correct' | 'cpu_wrong';
    correctCardId: string;
    selectedCardId: string;
    newlyDiscovered: boolean;
    message: string;
    winner?: 'p1' | 'p2';
    streak?: number;
    cheerText?: string;
  } | null;
  roundHistory: RoundSummaryItem[];
  allDiscoveredThisMatch: string[];
  usedCardIdsInMatch: string[];
  usedQuestionIdsInMatch: string[];
  pendingTapEvents: Array<{ player: 'p1' | 'p2'; cardId: string; timestamp: number }>;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    appScreen: ScreenId;
    score: number;
    lives: number;
    round: number;
    maxRounds: number;
    p2Score: number;
    discoveredCount: number;
    totalCards: number;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  getCards(): CardData[];
  getBattleState(): BattleState | null;
  startQuickBattle(mode?: BattleMode, cpuLevel?: CpuLevel, maxRounds?: RoundCount): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
