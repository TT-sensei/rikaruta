import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { planCpuMove } from '../src/cpuEngine';
import { getCardImagePath, hasCardArt, renderCardImage } from '../src/data/cardArt';
import { ALL_CARDS, filterCards, getCardById, validateCardDatabase } from '../src/data/cards';
import { generatePrintHtml } from '../src/printEngine';
import { getWeakCards, pickReviewQuestion } from '../src/reviewEngine';
import { StorageManager } from '../src/storage';
import { KarutaEngine } from '../src/gameEngine';
import type { SoundController } from '../src/audio';

function createMockSound(): SoundController {
  return {
    unlock() {},
    isMuted: () => false,
    toggleMute: () => false,
    setMuted() {},
    startBgm() {},
    stopBgm() {},
    playTap() {},
    playCorrect() {},
    playWrong() {},
    playRoundClear() {},
    playVictory() {},
  } as unknown as SoundController;
}

describe('Rikaruta Core Verification', () => {
  it('validates unified 200+ card database (all 5 waves) with zero errors, 3+ questions, valid relatedIds, and raster PNG art', () => {
    expect(ALL_CARDS.length).toBeGreaterThanOrEqual(200);
    expect(validateCardDatabase(ALL_CARDS)).toEqual([]);

    for (const card of ALL_CARDS) {
      expect(card.questions.length).toBeGreaterThanOrEqual(3);
      expect(hasCardArt(card.id)).toBe(true);
      expect(card.image).toBe(getCardImagePath(card.id));
      expect(card.image).toMatch(/^assets\/cards\/sci_[a-d]\d+\.png$/);
      expect(fs.existsSync(path.resolve(process.cwd(), card.image)), `Missing PNG asset ${card.image}`).toBe(true);
      const rendered = renderCardImage(card.id, card.name);
      expect(rendered).toContain('<img');
      expect(rendered).toContain(card.image);
      expect(rendered).not.toContain('<svg');
      for (const relId of card.relatedIds) {
        expect(getCardById(relId), `Missing relatedId ${relId} on ${card.id}`).toBeDefined();
      }
    }
  });

  it('provides at least 8 playable cards for every grade, domain, category, and difficulty filter', () => {
    for (const grade of [3, 4, 5, 6]) {
      expect(filterCards({ grade, domain: 'all', category: 'all', difficulty: 'all' }).length).toBeGreaterThanOrEqual(8);
      expect(filterCards({ grade, domain: 'C', category: 'all', difficulty: 'all' }).length).toBeGreaterThanOrEqual(8);
      expect(filterCards({ grade, domain: 'D', category: 'all', difficulty: 'all' }).length).toBeGreaterThanOrEqual(8);
    }

    for (const domain of ['A', 'B', 'C', 'D'] as const) {
      expect(filterCards({ grade: 'all', domain, category: 'all', difficulty: 'all' }).length).toBeGreaterThanOrEqual(8);
    }

    for (const category of ['tool', 'plant', 'animal', 'human', 'weather', 'earth', 'space', 'matter', 'energy', 'phenomenon'] as const) {
      expect(filterCards({ grade: 'all', domain: 'all', category, difficulty: 'all' }).length).toBeGreaterThanOrEqual(8);
    }

    for (const difficulty of ['basic', 'standard', 'advanced'] as const) {
      expect(filterCards({ grade: 'all', domain: 'all', category: 'all', difficulty }).length).toBeGreaterThanOrEqual(8);
    }

    const grade5Matter = filterCards({ grade: 5, domain: 'B', category: 'all', difficulty: 'all' });
    expect(grade5Matter.length).toBeGreaterThan(0);
    for (const c of grade5Matter) {
      expect(c.grades).toContain(5);
      expect(c.domains).toContain('B');
    }
  });

  it('fair CPU respects board card IDs and 3-tier accuracy/timing curves', () => {
    const board = ALL_CARDS.slice(0, 8).map((c) => c.id);
    const q = ALL_CARDS[0].questions[0];

    let begCorrect = 0;
    let midCorrect = 0;
    let advCorrect = 0;
    let begDelaySum = 0;
    let midDelaySum = 0;
    let advDelaySum = 0;
    const N = 200;

    for (let i = 0; i < N; i++) {
      const b = planCpuMove('beginner', board, q);
      const m = planCpuMove('intermediate', board, q);
      const a = planCpuMove('advanced', board, q);
      expect(board).toContain(b.cardId);
      expect(board).toContain(m.cardId);
      expect(board).toContain(a.cardId);
      expect(b.delayMs).toBeGreaterThanOrEqual(4500);
      expect(b.delayMs).toBeLessThanOrEqual(7500);
      expect(m.delayMs).toBeGreaterThanOrEqual(3000);
      expect(m.delayMs).toBeLessThanOrEqual(5500);
      expect(a.delayMs).toBeGreaterThanOrEqual(2000);
      expect(a.delayMs).toBeLessThanOrEqual(3800);
      if (b.cardId === q.answer) begCorrect++;
      if (m.cardId === q.answer) midCorrect++;
      if (a.cardId === q.answer) advCorrect++;
      begDelaySum += b.delayMs;
      midDelaySum += m.delayMs;
      advDelaySum += a.delayMs;
    }

    expect(advCorrect).toBeGreaterThan(midCorrect);
    expect(midCorrect).toBeGreaterThan(begCorrect);
    expect(advDelaySum / N).toBeLessThan(midDelaySum / N);
    expect(midDelaySum / N).toBeLessThan(begDelaySum / N);
  });

  it('defaults to 3-round battles and supports 1, 3, and 5 rounds in both CPU and 2P modes without double scoring', () => {
    // Default should be 3 rounds
    {
      const storage = new StorageManager();
      const engine = new KarutaEngine(storage, createMockSound(), () => {});
      expect(engine.startBattle(ALL_CARDS, 'cpu', 'beginner')).toBe(true);
      expect(engine.state!.maxRounds).toBe(3);
    }

    for (const mode of ['cpu', '2p'] as const) {
      for (const maxRounds of [1, 3, 5] as const) {
        const storage = new StorageManager();
        const engine = new KarutaEngine(storage, createMockSound(), () => {});
        expect(engine.startBattle(ALL_CARDS, mode, 'beginner', maxRounds)).toBe(true);
        expect(engine.state!.maxRounds).toBe(maxRounds);

        let totalAnswered = 0;
        let roundResultCount = 0;
        for (let r = 1; r <= maxRounds; r++) {
          const s = engine.state!;
          expect(s.round).toBe(r);
          expect(new Set(s.boardCardIds).size).toBe(8);
          for (let qIdx = 0; qIdx < 8; qIdx++) {
            const q = engine.state!.currentQuestion!;
            expect(engine.state!.boardCardIds).toContain(q.answer);
            const scorer = mode === '2p' && qIdx % 2 === 1 ? 'p2' : 'p1';
            // Tap correct answer twice to ensure no double scoring
            engine.handleTap(scorer, q.answer, 100);
            engine.handleTap(scorer, q.answer, 110);
            totalAnswered++;
            const step = engine.nextStep();
            if (qIdx < 7) {
              expect(step).toBe('question');
            } else if (r < maxRounds) {
              expect(step).toBe('roundResult');
              roundResultCount++;
              engine.startNextRound();
            } else {
              expect(step).toBe('finalResult');
            }
          }
        }

        expect(totalAnswered).toBe(maxRounds * 8);
        expect(roundResultCount).toBe(maxRounds - 1);
        if (mode === 'cpu') {
          expect(engine.state!.p1Score).toBe(maxRounds * 8);
          expect(engine.state!.p2Score).toBe(0);
        } else {
          expect(engine.state!.p1Score).toBe(maxRounds * 4);
          expect(engine.state!.p2Score).toBe(maxRounds * 4);
        }
        expect(storage.getDiscoveredCount()).toBe(maxRounds * 8);
        expect(storage.data.battleRecords.recentMatches[0]?.maxRounds).toBe(maxRounds);
      }
    }
  });

  it('handles 2P wrong-tap single-player lockout and review recording', () => {
    const storage = new StorageManager();
    const engine = new KarutaEngine(storage, createMockSound(), () => {});
    engine.startBattle(ALL_CARDS, '2p', 'beginner');
    const s = engine.state!;
    const q = s.currentQuestion!;
    const wrongCard = s.boardCardIds.find((id) => id !== q.answer)!;

    // 1P taps wrong -> only 1P locked out, 2P can still win!
    engine.handleTap('p1', wrongCard, 100);
    expect(s.p1LockedOut).toBe(true);
    expect(s.p2LockedOut).toBe(false);
    expect(s.questionResolved).toBe(false);

    // 2P taps right -> 2P scores 1
    engine.handleTap('p2', q.answer, 150);
    expect(s.questionResolved).toBe(true);
    expect(s.p2Score).toBe(1);
    expect(s.p1Score).toBe(0);

    // Record a wrong answer and verify review engine extracts it with a different question type
    storage.recordWrong(q.answer, q.id);
    const weak = getWeakCards(storage, { grade: 'all', domain: 'all', category: 'all', difficulty: 'all' });
    expect(weak.some((w) => w.card.id === q.answer)).toBe(true);
    const nextQ = pickReviewQuestion(weak[0].card, storage);
    expect(nextQ.answer).toBe(weak[0].card.id);
  });

  it('generates A4 print HTML with separate torifuda and yomifuda pages', () => {
    const html = generatePrintHtml('both', ALL_CARDS.slice(0, 8));
    expect(html).toContain('print-torifuda');
    expect(html).toContain('print-yomifuda');
    expect(html.match(/class="print-page"/g)?.length).toBe(2);
  });
});
