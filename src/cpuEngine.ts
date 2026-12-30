import { CPU_CONFIGS } from './data/curriculum';
import { getCardById } from './data/cards';
import type { CpuLevel, QuestionData } from './types';

export interface CpuDecision {
  cardId: string;
  delayMs: number;
}

/**
 * Fair CPU decision engine.
 * Only inspects the board's card IDs and the current question metadata.
 * Never reads DOM positions or peeks ahead at future questions.
 */
export function planCpuMove(
  level: CpuLevel,
  boardCardIds: string[],
  question: QuestionData,
  rng: () => number = Math.random,
): CpuDecision {
  const cfg = CPU_CONFIGS[level];
  const baseRange = cfg.maxDelayMs - cfg.minDelayMs;
  // Add small organic jitter so reaction times feel natural while staying within configured bounds
  const jitter = (rng() - 0.5) * 260;
  const rawDelay = cfg.minDelayMs + rng() * baseRange + jitter;
  const delayMs = Math.min(cfg.maxDelayMs, Math.max(cfg.minDelayMs, Math.round(rawDelay)));

  const willAnswerCorrectly = rng() < cfg.accuracy;
  if (willAnswerCorrectly && boardCardIds.includes(question.answer)) {
    return { cardId: question.answer, delayMs };
  }

  // Wrong choice: pick a plausible distractor from the current board
  const distractors = boardCardIds.filter((id) => id !== question.answer);
  if (distractors.length === 0) {
    return { cardId: boardCardIds[0] ?? question.answer, delayMs };
  }

  // Intermediate/Advanced CPU prefers same-domain or same-category distractors (knowledge-based near-miss)
  if (level !== 'beginner') {
    const targetCard = getCardById(question.answer);
    if (targetCard) {
      const similar = distractors.filter((id) => {
        const c = getCardById(id);
        if (!c) return false;
        return (
          c.domains.some((d) => targetCard.domains.includes(d)) ||
          c.categories.some((cat) => targetCard.categories.includes(cat))
        );
      });
      if (similar.length > 0) {
        const pick = similar[Math.floor(rng() * similar.length)];
        return { cardId: pick, delayMs };
      }
    }
  }

  const pick = distractors[Math.floor(rng() * distractors.length)];
  return { cardId: pick, delayMs };
}
