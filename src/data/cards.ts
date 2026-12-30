import type { CardData, FilterCriteria } from '../types';
import { CARDS_A } from './cardsA';
import { CARDS_A_EXT } from './cardsA2';
import { CARDS_B } from './cardsB';
import { CARDS_B_EXT } from './cardsB2';
import { CARDS_C } from './cardsC';
import { CARDS_C_EXT1 } from './cardsC2';
import { CARDS_C_EXT2 } from './cardsC3';
import { CARDS_D } from './cardsD';
import { CARDS_D_EXT1 } from './cardsD2';
import { CARDS_D_EXT2 } from './cardsD3';

export const ALL_CARDS: CardData[] = [
  ...CARDS_A,
  ...CARDS_A_EXT,
  ...CARDS_B,
  ...CARDS_B_EXT,
  ...CARDS_C,
  ...CARDS_C_EXT1,
  ...CARDS_C_EXT2,
  ...CARDS_D,
  ...CARDS_D_EXT1,
  ...CARDS_D_EXT2,
];

const CARD_MAP = new Map<string, CardData>();
for (const card of ALL_CARDS) {
  CARD_MAP.set(card.id, card);
}

export function getCardById(id: string): CardData | undefined {
  return CARD_MAP.get(id);
}

export function filterCards(criteria: FilterCriteria, source: CardData[] = ALL_CARDS): CardData[] {
  return source.filter((card) => {
    if (criteria.grade !== 'all' && !card.grades.includes(criteria.grade)) return false;
    if (criteria.domain !== 'all' && !card.domains.includes(criteria.domain)) return false;
    if (criteria.category !== 'all' && !card.categories.includes(criteria.category)) return false;
    if (criteria.difficulty !== 'all' && card.difficulty !== criteria.difficulty) return false;
    return true;
  });
}

export function validateCardDatabase(cards: CardData[] = ALL_CARDS): string[] {
  const errors: string[] = [];
  const seenCardIds = new Set<string>();
  const seenQuestionIds = new Set<string>();

  for (const card of cards) {
    if (!card.id || seenCardIds.has(card.id)) {
      errors.push(`Duplicate or missing card ID: ${card.id}`);
    }
    seenCardIds.add(card.id);

    if (!card.name || !card.reading || !card.explanation || !card.function || !card.howTo || !card.safety) {
      errors.push(`Missing required text fields on card: ${card.id}`);
    }
    if (!card.grades.length || card.grades.some((g) => g < 3 || g > 6)) {
      errors.push(`Invalid grades on card: ${card.id}`);
    }
    if (!card.domains.length) {
      errors.push(`Missing domains on card: ${card.id}`);
    }
    if (!card.categories.length) {
      errors.push(`Missing categories on card: ${card.id}`);
    }
    if (card.questions.length < 2) {
      errors.push(`Card ${card.id} must have at least 2 questions`);
    }
    for (const q of card.questions) {
      if (!q.id || seenQuestionIds.has(q.id)) {
        errors.push(`Duplicate or missing question ID: ${q.id}`);
      }
      seenQuestionIds.add(q.id);
      if (q.answer !== card.id) {
        errors.push(`Question ${q.id} answer (${q.answer}) does not match card ${card.id}`);
      }
      if (!q.text) {
        errors.push(`Question ${q.id} is missing text`);
      }
    }
  }
  return errors;
}
