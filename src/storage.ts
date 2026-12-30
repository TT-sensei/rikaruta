import { deleteState, loadState, registerAutoSave, saveState } from './platform';
import type {
  CardProgress,
  FilterCriteria,
  MasteryState,
  MatchRecord,
  QuestionType,
  RoundCount,
  SaveData,
} from './types';

const STORAGE_KEY = 'rikaruta_save_v1';
const SCHEMA_VERSION = 1;

export const DEFAULT_ROUNDS: RoundCount = 3;

export const DEFAULT_FILTERS: FilterCriteria = {
  grade: 'all',
  domain: 'all',
  category: 'all',
  difficulty: 'all',
};

export function createDefaultSave(): SaveData {
  return {
    schemaVersion: SCHEMA_VERSION,
    cards: {},
    recentQuestionIds: [],
    battleRecords: {
      totalMatches: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      highScore: 0,
      recentMatches: [],
    },
    settings: {
      muted: false,
      lastFilters: { ...DEFAULT_FILTERS },
      lastMode: 'cpu',
      lastCpuLevel: 'beginner',
      lastRounds: DEFAULT_ROUNDS,
    },
  };
}

export function createDefaultCardProgress(): CardProgress {
  return {
    discovered: false,
    correctCount: 0,
    wrongCount: 0,
    masteredQuestionTypes: [],
    correctQuestionIds: [],
    wrongQuestionIds: [],
    lastAttemptDate: null,
    favorite: false,
  };
}

function hydrateSave(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveData>;

  const cards: Record<string, CardProgress> = {};
  if (obj.cards && typeof obj.cards === 'object') {
    for (const [id, val] of Object.entries(obj.cards)) {
      if (val && typeof val === 'object') {
        const c = val as Partial<CardProgress>;
        cards[id] = {
          discovered: Boolean(c.discovered),
          correctCount: Number.isFinite(c.correctCount) ? Number(c.correctCount) : 0,
          wrongCount: Number.isFinite(c.wrongCount) ? Number(c.wrongCount) : 0,
          masteredQuestionTypes: Array.isArray(c.masteredQuestionTypes) ? [...c.masteredQuestionTypes] : [],
          correctQuestionIds: Array.isArray(c.correctQuestionIds) ? [...c.correctQuestionIds] : [],
          wrongQuestionIds: Array.isArray(c.wrongQuestionIds) ? [...c.wrongQuestionIds] : [],
          lastAttemptDate: typeof c.lastAttemptDate === 'string' ? c.lastAttemptDate : null,
          favorite: Boolean(c.favorite),
        };
      }
    }
  }

  const br = obj.battleRecords && typeof obj.battleRecords === 'object' ? obj.battleRecords : base.battleRecords;
  const st = obj.settings && typeof obj.settings === 'object' ? obj.settings : base.settings;
  const lf = st.lastFilters && typeof st.lastFilters === 'object' ? st.lastFilters : DEFAULT_FILTERS;
  const parsedRounds: RoundCount =
    st.lastRounds === 1 || st.lastRounds === 3 || st.lastRounds === 5 ? st.lastRounds : DEFAULT_ROUNDS;

  return {
    schemaVersion: SCHEMA_VERSION,
    cards,
    recentQuestionIds: Array.isArray(obj.recentQuestionIds) ? obj.recentQuestionIds.slice(-80) : [],
    battleRecords: {
      totalMatches: Number.isFinite(br.totalMatches) ? Number(br.totalMatches) : 0,
      wins: Number.isFinite(br.wins) ? Number(br.wins) : 0,
      losses: Number.isFinite(br.losses) ? Number(br.losses) : 0,
      draws: Number.isFinite(br.draws) ? Number(br.draws) : 0,
      highScore: Number.isFinite(br.highScore) ? Number(br.highScore) : 0,
      recentMatches: Array.isArray(br.recentMatches) ? br.recentMatches.slice(0, 20) : [],
    },
    settings: {
      muted: Boolean(st.muted),
      lastFilters: {
        grade: lf.grade ?? 'all',
        domain: lf.domain ?? 'all',
        category: lf.category ?? 'all',
        difficulty: lf.difficulty ?? 'all',
      },
      lastMode: st.lastMode === '2p' ? '2p' : 'cpu',
      lastCpuLevel:
        st.lastCpuLevel === 'intermediate' || st.lastCpuLevel === 'advanced' ? st.lastCpuLevel : 'beginner',
      lastRounds: parsedRounds,
    },
  };
}

export class StorageManager {
  public data: SaveData = createDefaultSave();
  private unsubscribeAutoSave: (() => void) | null = null;

  public async init(): Promise<SaveData> {
    const loaded = await loadState<SaveData | null>(STORAGE_KEY, null);
    this.data = hydrateSave(loaded);
    this.unsubscribeAutoSave?.();
    this.unsubscribeAutoSave = registerAutoSave(
      () => ({ [STORAGE_KEY]: this.data }),
      { intervalMs: 12000, key: STORAGE_KEY },
    );
    return this.data;
  }

  public async persist(): Promise<void> {
    try {
      await saveState(STORAGE_KEY, this.data);
    } catch {
      // localStorage only
    }
  }

  public async resetAll(): Promise<void> {
    this.data = createDefaultSave();
    try {
      await deleteState(STORAGE_KEY);
    } catch {
      // ignore
    }
    await this.persist();
  }

  public getCardProgress(cardId: string): CardProgress {
    return this.data.cards[cardId] ?? createDefaultCardProgress();
  }

  public getMastery(cardId: string): MasteryState {
    const p = this.data.cards[cardId];
    if (!p || !p.discovered) {
      if (p && p.wrongCount > 0) return 'learning';
      return 'undiscovered';
    }
    // Mastered requires answering at least 2 different question types (or 2+ distinct questions) correctly
    const distinctTypes = new Set(p.masteredQuestionTypes).size;
    const distinctQuestions = new Set(p.correctQuestionIds).size;
    if (distinctTypes >= 2 || (distinctQuestions >= 2 && p.correctCount >= 3)) {
      return 'mastered';
    }
    if (p.correctCount + p.wrongCount >= 2 || p.wrongCount > 0) {
      return 'learning';
    }
    return 'discovered';
  }

  public recordCorrect(cardId: string, questionId: string, questionType: QuestionType): boolean {
    const existing = this.data.cards[cardId] ?? createDefaultCardProgress();
    const newlyDiscovered = !existing.discovered;
    existing.discovered = true;
    existing.correctCount += 1;
    if (!existing.masteredQuestionTypes.includes(questionType)) {
      existing.masteredQuestionTypes.push(questionType);
    }
    if (!existing.correctQuestionIds.includes(questionId)) {
      existing.correctQuestionIds.push(questionId);
    }
    existing.lastAttemptDate = new Date().toISOString().slice(0, 10);
    this.data.cards[cardId] = existing;
    this.pushRecentQuestion(questionId);
    void this.persist();
    return newlyDiscovered;
  }

  public recordWrong(cardId: string, questionId: string): void {
    const existing = this.data.cards[cardId] ?? createDefaultCardProgress();
    existing.wrongCount += 1;
    if (!existing.wrongQuestionIds.includes(questionId)) {
      existing.wrongQuestionIds.push(questionId);
    }
    existing.lastAttemptDate = new Date().toISOString().slice(0, 10);
    this.data.cards[cardId] = existing;
    this.pushRecentQuestion(questionId);
    void this.persist();
  }

  public toggleFavorite(cardId: string): boolean {
    const existing = this.data.cards[cardId] ?? createDefaultCardProgress();
    existing.favorite = !existing.favorite;
    this.data.cards[cardId] = existing;
    void this.persist();
    return existing.favorite;
  }

  public recordMatch(record: MatchRecord): void {
    const br = this.data.battleRecords;
    br.totalMatches += 1;
    if (record.winner === 'p1') br.wins += 1;
    else if (record.winner === 'p2') br.losses += 1;
    else br.draws += 1;
    if (record.p1Score > br.highScore) br.highScore = record.p1Score;
    br.recentMatches = [record, ...br.recentMatches].slice(0, 20);
    void this.persist();
  }

  public getDiscoveredCount(): number {
    return Object.values(this.data.cards).filter((c) => c.discovered).length;
  }

  private pushRecentQuestion(questionId: string): void {
    const filtered = this.data.recentQuestionIds.filter((id) => id !== questionId);
    filtered.push(questionId);
    this.data.recentQuestionIds = filtered.slice(-80);
  }
}
