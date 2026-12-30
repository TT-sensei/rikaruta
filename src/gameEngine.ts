import type { SoundController } from './audio';
import { planCpuMove } from './cpuEngine';
import { ALL_CARDS, getCardById } from './data/cards';
import { pickReviewQuestion } from './reviewEngine';
import type { StorageManager } from './storage';
import type { BattleMode, BattleState, CardData, CpuLevel, QuestionData, RoundCount } from './types';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class KarutaEngine {
  public state: BattleState | null = null;
  private pool: CardData[] = [];
  private reviewTargets: CardData[] = [];
  private onStateChange: () => void;

  constructor(
    private storage: StorageManager,
    private sound: SoundController,
    onStateChange: () => void,
  ) {
    this.onStateChange = onStateChange;
  }

  public startBattle(
    pool: CardData[],
    mode: BattleMode,
    cpuLevel: CpuLevel,
    maxRounds: RoundCount = 3,
  ): boolean {
    if (pool.length < 8) return false;
    const validRounds: RoundCount = maxRounds === 1 || maxRounds === 3 || maxRounds === 5 ? maxRounds : 3;
    this.pool = [...pool];
    this.reviewTargets = [];
    this.state = {
      mode,
      cpuLevel,
      isReviewMode: false,
      round: 1,
      maxRounds: validRounds,
      questionIndex: 0,
      questionsPerRound: 8,
      boardCardIds: [],
      roundQuestions: [],
      currentQuestion: null,
      p1Score: 0,
      p2Score: 0,
      p1RoundScore: 0,
      p2RoundScore: 0,
      p1Streak: 0,
      p2Streak: 0,
      p1LockedOut: false,
      p2LockedOut: false,
      questionResolved: false,
      questionElapsedMs: 0,
      cpuPlannedDelayMs: 3000,
      cpuPlannedCardId: null,
      cpuActed: false,
      lastFeedback: null,
      roundHistory: [],
      allDiscoveredThisMatch: [],
      usedCardIdsInMatch: [],
      usedQuestionIdsInMatch: [],
      pendingTapEvents: [],
    };
    this.setupRound();
    this.onStateChange();
    return true;
  }

  public startReviewBattle(weakCards: CardData[]): boolean {
    if (weakCards.length === 0) return false;
    this.reviewTargets = weakCards.slice(0, 8);
    this.pool = ALL_CARDS;
    this.state = {
      mode: 'cpu',
      cpuLevel: 'beginner',
      isReviewMode: true,
      round: 1,
      maxRounds: 1,
      questionIndex: 0,
      questionsPerRound: this.reviewTargets.length,
      boardCardIds: [],
      roundQuestions: [],
      currentQuestion: null,
      p1Score: 0,
      p2Score: 0,
      p1RoundScore: 0,
      p2RoundScore: 0,
      p1Streak: 0,
      p2Streak: 0,
      p1LockedOut: false,
      p2LockedOut: false,
      questionResolved: false,
      questionElapsedMs: 0,
      cpuPlannedDelayMs: 999999, // No CPU racing in review mode
      cpuPlannedCardId: null,
      cpuActed: false,
      lastFeedback: null,
      roundHistory: [],
      allDiscoveredThisMatch: [],
      usedCardIdsInMatch: [],
      usedQuestionIdsInMatch: [],
      pendingTapEvents: [],
    };
    this.setupReviewRound();
    this.onStateChange();
    return true;
  }

  private setupReviewRound(): void {
    const s = this.state;
    if (!s) return;
    const targetIds = this.reviewTargets.map((c) => c.id);
    const distractors = shuffle(ALL_CARDS.filter((c) => !targetIds.includes(c.id)))
      .slice(0, Math.max(0, 8 - targetIds.length))
      .map((c) => c.id);
    s.boardCardIds = shuffle([...targetIds, ...distractors]);
    s.roundQuestions = shuffle(this.reviewTargets).map((card) => pickReviewQuestion(card, this.storage));
    s.questionsPerRound = s.roundQuestions.length;
    s.questionIndex = 0;
    s.p1RoundScore = 0;
    s.p2RoundScore = 0;
    s.roundHistory = [];
    this.loadQuestion(0);
  }

  private setupRound(): void {
    const s = this.state;
    if (!s) return;

    // Prioritize cards not yet used in this match
    const unused = shuffle(this.pool.filter((c) => !s.usedCardIdsInMatch.includes(c.id)));
    let selected: CardData[] = unused.slice(0, 8);

    if (selected.length < 8) {
      // If pool has fewer than 40 cards, fill remaining slots without duplicating on this board
      const selectedIds = new Set(selected.map((c) => c.id));
      const fallback = shuffle(this.pool.filter((c) => !selectedIds.has(c.id)));
      selected = [...selected, ...fallback.slice(0, 8 - selected.length)];
    }

    s.boardCardIds = shuffle(selected.map((c) => c.id));
    for (const c of selected) {
      if (!s.usedCardIdsInMatch.includes(c.id)) {
        s.usedCardIdsInMatch.push(c.id);
      }
    }

    // Pick 1 question per board card, avoiding recent questions
    const recentSet = new Set([...this.storage.data.recentQuestionIds, ...s.usedQuestionIdsInMatch]);
    const questions: QuestionData[] = shuffle(selected).map((card) => {
      const fresh = card.questions.filter((q) => !recentSet.has(q.id));
      const candidates = fresh.length > 0 ? fresh : card.questions;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      s.usedQuestionIdsInMatch.push(chosen.id);
      return chosen;
    });

    s.roundQuestions = questions;
    s.questionsPerRound = questions.length;
    s.questionIndex = 0;
    s.p1RoundScore = 0;
    s.p2RoundScore = 0;
    s.roundHistory = [];
    this.loadQuestion(0);
  }

  private loadQuestion(index: number): void {
    const s = this.state;
    if (!s) return;
    const q = s.roundQuestions[index] ?? null;
    s.questionIndex = index;
    s.currentQuestion = q;
    s.p1LockedOut = false;
    s.p2LockedOut = false;
    s.questionResolved = false;
    s.questionElapsedMs = 0;
    s.cpuActed = false;
    s.lastFeedback = null;
    s.pendingTapEvents = [];

    if (q && s.mode === 'cpu' && !s.isReviewMode) {
      const decision = planCpuMove(s.cpuLevel, s.boardCardIds, q);
      s.cpuPlannedDelayMs = decision.delayMs;
      s.cpuPlannedCardId = decision.cardId;
    } else {
      s.cpuPlannedDelayMs = 999999;
      s.cpuPlannedCardId = null;
    }
  }

  public tick(dtMs: number): void {
    const s = this.state;
    if (!s || !s.currentQuestion || s.questionResolved) return;

    // Resolve any queued simultaneous 2P taps in timestamp order
    if (s.pendingTapEvents.length > 0) {
      const sorted = [...s.pendingTapEvents].sort((a, b) => a.timestamp - b.timestamp);
      s.pendingTapEvents = [];
      for (const ev of sorted) {
        if (s.questionResolved) break;
        this.processTapNow(ev.player, ev.cardId);
      }
      if (s.questionResolved) return;
    }

    s.questionElapsedMs += dtMs;

    // Fair CPU timing check
    if (s.mode === 'cpu' && !s.isReviewMode && !s.cpuActed && s.cpuPlannedCardId) {
      if (s.questionElapsedMs >= s.cpuPlannedDelayMs) {
        s.cpuActed = true;
        this.handleCpuAction(s.cpuPlannedCardId);
      }
    }
  }

  public handleTap(player: 'p1' | 'p2', cardId: string, timestamp: number = performance.now()): void {
    const s = this.state;
    if (!s || !s.currentQuestion || s.questionResolved) return;

    // Prevent duplicate tap on the same player/card
    if (player === 'p1' && s.p1LockedOut) return;
    if (player === 'p2' && s.p2LockedOut) return;
    if (s.pendingTapEvents.some((e) => e.player === player)) return;

    this.sound.unlock();
    this.sound.playTap();

    if (s.mode === '2p') {
      // Queue for timestamp comparison on next microtask/frame if simultaneous
      s.pendingTapEvents.push({ player, cardId, timestamp });
      // Process synchronously sorted by timestamp so single taps feel instant
      const sorted = [...s.pendingTapEvents].sort((a, b) => a.timestamp - b.timestamp);
      s.pendingTapEvents = [];
      for (const ev of sorted) {
        if (s.questionResolved) break;
        this.processTapNow(ev.player, ev.cardId);
      }
    } else {
      this.processTapNow('p1', cardId);
    }
  }

  private processTapNow(player: 'p1' | 'p2', cardId: string): void {
    const s = this.state;
    if (!s || !s.currentQuestion || s.questionResolved) return;

    const q = s.currentQuestion;
    const isCorrect = cardId === q.answer;
    const correctCard = getCardById(q.answer);

    if (isCorrect) {
      s.questionResolved = true;
      let streak = 1;
      if (player === 'p1') {
        s.p1Score += 1;
        s.p1RoundScore += 1;
        s.p1Streak += 1;
        if (s.mode === '2p') s.p2Streak = 0;
        streak = s.p1Streak;
      } else {
        s.p2Score += 1;
        s.p2RoundScore += 1;
        s.p2Streak += 1;
        s.p1Streak = 0;
        streak = s.p2Streak;
      }
      const cheers = ['せいかい！', 'やったね！', 'ナイス！', 'ばっちり！'];
      const cheerText =
        streak >= 5
          ? `${streak}れんぞく！すごすぎる！`
          : streak === 4
            ? '4れんぞく！ノッてるね！'
            : streak === 3
              ? '3れんぞく！すごい！'
              : streak === 2
                ? '2れんぞく！やったね！'
                : cheers[(s.p1Score + s.p2Score + s.questionIndex) % cheers.length];

      const newlyDiscovered = this.storage.recordCorrect(q.answer, q.id, q.type);
      if (newlyDiscovered && !s.allDiscoveredThisMatch.includes(q.answer)) {
        s.allDiscoveredThisMatch.push(q.answer);
      }
      s.roundHistory.push({
        cardId: q.answer,
        questionId: q.id,
        winner: player,
        newlyDiscovered,
      });
      s.lastFeedback = {
        outcome: player === 'p1' ? 'p1_correct' : 'p2_correct',
        correctCardId: q.answer,
        selectedCardId: cardId,
        newlyDiscovered,
        winner: player,
        streak,
        cheerText,
        message:
          s.mode === '2p'
            ? `${player === 'p1' ? '1P' : '2P'}のせいかい！ ＋1てん`
            : `${cheerText} ＋1てん`,
      };
      this.sound.playCorrect(streak);
      this.onStateChange();
      return;
    }

    // Wrong answer handling
    this.sound.playWrong();
    if (s.mode === '2p') {
      if (player === 'p1') {
        s.p1LockedOut = true;
        s.p1Streak = 0;
      } else {
        s.p2LockedOut = true;
        s.p2Streak = 0;
      }

      // If both players missed, resolve question and show explanation
      if (s.p1LockedOut && s.p2LockedOut) {
        s.questionResolved = true;
        this.storage.recordWrong(q.answer, q.id);
        s.roundHistory.push({ cardId: q.answer, questionId: q.id, winner: 'none', newlyDiscovered: false });
        s.lastFeedback = {
          outcome: 'both_wrong',
          correctCardId: q.answer,
          selectedCardId: cardId,
          newlyDiscovered: false,
          message: `ふたりとも おてつき！ 正解は「${correctCard?.name ?? ''}」`,
        };
      }
      this.onStateChange();
      return;
    }

    // 1P vs CPU (or Review mode): wrong tap immediately reveals answer + explanation, no point deduction
    s.p1Streak = 0;
    s.questionResolved = true;
    this.storage.recordWrong(q.answer, q.id);
    s.roundHistory.push({ cardId: q.answer, questionId: q.id, winner: 'none', newlyDiscovered: false });
    s.lastFeedback = {
      outcome: 'p1_wrong',
      correctCardId: q.answer,
      selectedCardId: cardId,
      newlyDiscovered: false,
      message: `ざんねん！ 正解は「${correctCard?.name ?? ''}」だよ`,
    };
    this.onStateChange();
  }

  private handleCpuAction(cardId: string): void {
    const s = this.state;
    if (!s || !s.currentQuestion || s.questionResolved) return;
    const q = s.currentQuestion;
    const correctCard = getCardById(q.answer);

    if (cardId === q.answer) {
      s.questionResolved = true;
      s.p1Streak = 0;
      s.p2Score += 1;
      s.p2RoundScore += 1;
      this.storage.recordWrong(q.answer, q.id);
      s.roundHistory.push({ cardId: q.answer, questionId: q.id, winner: 'p2', newlyDiscovered: false });
      s.lastFeedback = {
        outcome: 'cpu_correct',
        correctCardId: q.answer,
        selectedCardId: cardId,
        newlyDiscovered: false,
        message: `CPUがとった！ 正解は「${correctCard?.name ?? ''}」`,
      };
      this.sound.playWrong();
      this.onStateChange();
    } else {
      // CPU missed! Lock CPU out for this question so the player has a clear chance to take it!
      s.p2LockedOut = true;
      s.lastFeedback = {
        outcome: 'cpu_wrong',
        correctCardId: q.answer,
        selectedCardId: cardId,
        newlyDiscovered: false,
        message: 'CPUがおてつき！ チャンスだよ！',
      };
      this.onStateChange();
    }
  }

  /**
   * Advances to the next question, round result, or final result.
   * Returns 'question' | 'roundResult' | 'finalResult'.
   */
  public nextStep(): 'question' | 'roundResult' | 'finalResult' {
    const s = this.state;
    if (!s) return 'finalResult';

    const nextIdx = s.questionIndex + 1;
    if (nextIdx < s.questionsPerRound) {
      this.loadQuestion(nextIdx);
      this.onStateChange();
      return 'question';
    }

    // Round finished
    if (s.isReviewMode || s.round >= s.maxRounds) {
      if (!s.isReviewMode) {
        const winner = s.p1Score > s.p2Score ? 'p1' : s.p2Score > s.p1Score ? 'p2' : 'draw';
        const recordedRounds: RoundCount =
          s.maxRounds === 1 || s.maxRounds === 3 || s.maxRounds === 5 ? s.maxRounds : 3;
        this.storage.recordMatch({
          date: new Date().toISOString().slice(0, 10),
          mode: s.mode,
          cpuLevel: s.mode === 'cpu' ? s.cpuLevel : undefined,
          maxRounds: recordedRounds,
          p1Score: s.p1Score,
          p2Score: s.p2Score,
          winner,
        });
      }
      this.sound.playVictory();
      this.onStateChange();
      return 'finalResult';
    }

    this.sound.playRoundClear();
    this.onStateChange();
    return 'roundResult';
  }

  public startNextRound(): void {
    const s = this.state;
    if (!s) return;
    s.round += 1;
    this.setupRound();
    this.onStateChange();
  }
}
