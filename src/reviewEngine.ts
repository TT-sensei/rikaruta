import { ALL_CARDS, filterCards } from './data/cards';
import type { StorageManager } from './storage';
import type { CardData, FilterCriteria, QuestionData } from './types';

export interface WeakCardEntry {
  card: CardData;
  wrongCount: number;
  correctCount: number;
  lastAttemptDate: string | null;
  masteredTypesCount: number;
}

export function getWeakCards(storage: StorageManager, criteria: FilterCriteria): WeakCardEntry[] {
  const pool = filterCards(criteria, ALL_CARDS);
  const entries: WeakCardEntry[] = [];

  for (const card of pool) {
    const p = storage.getCardProgress(card.id);
    if (p.wrongCount > 0) {
      entries.push({
        card,
        wrongCount: p.wrongCount,
        correctCount: p.correctCount,
        lastAttemptDate: p.lastAttemptDate,
        masteredTypesCount: p.masteredQuestionTypes.length,
      });
    }
  }

  // Sort by highest wrong count, then unmastered first, then most recent attempt
  entries.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    if (a.masteredTypesCount !== b.masteredTypesCount) return a.masteredTypesCount - b.masteredTypesCount;
    return (b.lastAttemptDate ?? '').localeCompare(a.lastAttemptDate ?? '');
  });

  return entries;
}

/**
 * Picks a question for review that prioritizes a different question type
 * from ones the player has already mastered, ensuring true understanding.
 */
export function pickReviewQuestion(card: CardData, storage: StorageManager): QuestionData {
  const progress = storage.getCardProgress(card.id);
  const unmasteredType = card.questions.filter(
    (q) => !progress.masteredQuestionTypes.includes(q.type),
  );
  if (unmasteredType.length > 0) {
    return unmasteredType[Math.floor(Math.random() * unmasteredType.length)];
  }
  const notYetCorrect = card.questions.filter(
    (q) => !progress.correctQuestionIds.includes(q.id),
  );
  if (notYetCorrect.length > 0) {
    return notYetCorrect[Math.floor(Math.random() * notYetCorrect.length)];
  }
  return card.questions[Math.floor(Math.random() * card.questions.length)];
}
