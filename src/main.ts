import { SoundController } from './audio';
import { ALL_CARDS, filterCards, getCardById, validateCardDatabase } from './data/cards';
import { DOMAINS } from './data/curriculum';
import { CelebrationEffects } from './effects';
import { KarutaEngine } from './gameEngine';
import type { PrintMode } from './printEngine';
import { getWeakCards } from './reviewEngine';
import { DEFAULT_FILTERS, DEFAULT_ROUNDS, StorageManager } from './storage';
import type {
  BattleMode,
  CategoryId,
  CpuLevel,
  Difficulty,
  DomainCode,
  FilterCriteria,
  GameHandle,
  RoundCount,
  ScreenId,
} from './types';
import { renderApp, type UiContext } from './ui/screens';

class AmbientBackground {
  private canvas: HTMLCanvasElement | null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: Array<{ x: number; y: number; vx: number; vy: number; r: number; color: string; symbol: string }> = [];
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
      const palette = ['#F59E0B', '#3B82F6', '#22C55E', '#8B5CF6'];
      const symbols = ['⚡', '🧪', '🌱', '🌍', '✦', '○'];
      for (let i = 0; i < 18; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 18,
          vy: -8 - Math.random() * 14,
          r: 14 + Math.random() * 14,
          color: palette[i % palette.length],
          symbol: symbols[i % symbols.length],
        });
      }
    }
  }

  public resize(): void {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(this.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  public step(dtSec: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle soft warm-cool lab desk gradient
    const grad = ctx.createLinearGradient(0, 0, this.width, this.height);
    grad.addColorStop(0, '#F8FAFC');
    grad.addColorStop(0.5, '#EFF6FF');
    grad.addColorStop(1, '#F5F3FF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    for (const p of this.particles) {
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (p.y < -30) {
        p.y = this.height + 30;
        p.x = Math.random() * this.width;
      }
      if (p.x < -30) p.x = this.width + 30;
      if (p.x > this.width + 30) p.x = -30;

      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.25;
      ctx.font = `${Math.round(p.r)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.symbol, p.x, p.y);
      ctx.restore();
    }
  }
}

class RikarutaApp {
  private root: HTMLElement;
  private storage = new StorageManager();
  private sound = new SoundController(false);
  private engine: KarutaEngine;
  private bg: AmbientBackground;
  private fx: CelebrationEffects;
  private screen: ScreenId = 'title';
  private paused = false;
  private lastTs = performance.now();

  private setupFilters: FilterCriteria = { ...DEFAULT_FILTERS };
  private setupMode: BattleMode = 'cpu';
  private setupCpuLevel: CpuLevel = 'beginner';
  private setupRounds: RoundCount = DEFAULT_ROUNDS;
  private encyclopediaFilters: FilterCriteria & { status: 'all' | 'discovered' | 'undiscovered' | 'favorite' } = {
    ...DEFAULT_FILTERS,
    status: 'all',
  };
  private selectedCardId: string | null = null;
  private reviewFilters: FilterCriteria = { ...DEFAULT_FILTERS };
  private printFilters: FilterCriteria = { ...DEFAULT_FILTERS };
  private printMode: PrintMode = 'both';
  private showResetConfirm = false;

  private lastCpuBarUpdate = 0;
  private cpuHandKey: string | null = null;
  private cpuHandWaypoints: number[] = [];
  private cpuHandX = 0;
  private cpuHandY = 0;
  private cpuHandInitialized = false;

  private celebrationRemainingMs = 0;
  private calloutPos: { xPct: number; yPct: number } | null = null;
  private lastCelebratedKey: string | null = null;

  constructor() {
    const appEl = document.getElementById('app');
    if (!appEl) throw new Error('#app container not found');
    this.root = appEl;
    this.bg = new AmbientBackground(document.getElementById('bg-canvas') as HTMLCanvasElement | null);
    this.fx = new CelebrationEffects(document.getElementById('fx-canvas') as HTMLCanvasElement | null);
    this.engine = new KarutaEngine(this.storage, this.sound, () => this.onEngineStateChange());

    // Validate unified card database integrity on boot
    const dbErrors = validateCardDatabase(ALL_CARDS);
    if (dbErrors.length > 0) {
      console.error('Card DB validation errors:', dbErrors);
    }

    this.bindEvents();
    this.registerGameHandle();
  }

  public async boot(): Promise<void> {
    await this.storage.init();
    this.setupFilters = { ...this.storage.data.settings.lastFilters };
    this.setupMode = this.storage.data.settings.lastMode;
    this.setupCpuLevel = this.storage.data.settings.lastCpuLevel;
    this.setupRounds = this.storage.data.settings.lastRounds;
    this.sound.setMuted(this.storage.data.settings.muted);
    this.render();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  private loop(ts: number): void {
    const dtMs = Math.min(100, Math.max(0, ts - this.lastTs));
    this.lastTs = ts;
    if (!this.paused) {
      this.stepSimulation(dtMs);
    }
    requestAnimationFrame((next) => this.loop(next));
  }

  private stepSimulation(dtMs: number): void {
    this.bg.step(dtMs / 1000);
    this.fx.step(dtMs / 1000);
    if (this.celebrationRemainingMs > 0) {
      this.celebrationRemainingMs = Math.max(0, this.celebrationRemainingMs - dtMs);
      if (this.celebrationRemainingMs === 0) {
        this.render();
      }
    }
    if (this.screen === 'battle' || this.screen === 'reviewBattle') {
      const prevResolved = this.engine.state?.questionResolved ?? false;
      this.engine.tick(dtMs);
      // Smoothly update CPU progress bar & wandering hand without re-rendering full DOM every frame
      const s = this.engine.state;
      if (s && !s.questionResolved && s.mode === 'cpu' && !s.isReviewMode && !s.cpuActed) {
        if (performance.now() - this.lastCpuBarUpdate > 80) {
          this.lastCpuBarUpdate = performance.now();
          const bar = this.root.querySelector<HTMLElement>('.cpu-think-bar');
          if (bar) {
            const pct = Math.min(100, Math.round((s.questionElapsedMs / Math.max(1, s.cpuPlannedDelayMs)) * 100));
            bar.style.width = `${pct}%`;
          }
        }
        this.updateCpuHand(dtMs);
      } else {
        this.cpuHandKey = null;
        this.cpuHandInitialized = false;
      }
      if (!prevResolved && this.engine.state?.questionResolved) {
        this.render();
      }
    } else {
      this.cpuHandKey = null;
      this.cpuHandInitialized = false;
    }
    this.syncGameHandle();
  }

  private updateCpuHand(dtMs: number): void {
    const s = this.engine.state;
    if (!s || !s.currentQuestion || s.questionResolved || s.cpuActed || s.mode !== 'cpu' || s.isReviewMode) return;

    const wrap = this.root.querySelector<HTMLElement>('.battle-board-wrap');
    const hand = this.root.querySelector<HTMLElement>('.cpu-hand');
    if (!wrap || !hand) return;

    const cards = wrap.querySelectorAll<HTMLElement>('.torifuda');
    if (cards.length === 0) return;

    const key = `${s.round}:${s.questionIndex}:${s.currentQuestion.id}`;
    if (this.cpuHandKey !== key) {
      this.cpuHandKey = key;
      this.cpuHandInitialized = false;
      const count = Math.max(3, Math.min(5, Math.round(s.cpuPlannedDelayMs / 1100)));
      const waypoints: number[] = [];
      let prevIdx = -1;
      for (let i = 0; i < count; i++) {
        let nextIdx = Math.floor(Math.random() * cards.length);
        if (cards.length > 1 && nextIdx === prevIdx) {
          nextIdx = (nextIdx + 1 + Math.floor(Math.random() * (cards.length - 1))) % cards.length;
        }
        waypoints.push(nextIdx);
        prevIdx = nextIdx;
      }
      this.cpuHandWaypoints = waypoints;
    }

    const wrapRect = wrap.getBoundingClientRect();
    if (wrapRect.width <= 0 || wrapRect.height <= 0) return;

    if (!this.cpuHandInitialized) {
      this.cpuHandX = wrapRect.width * 0.5;
      this.cpuHandY = Math.min(28, wrapRect.height * 0.08);
      this.cpuHandInitialized = true;
    }

    const getCardPoint = (cardEl: HTMLElement) => {
      const r = cardEl.getBoundingClientRect();
      return {
        x: r.left - wrapRect.left + r.width * 0.56,
        y: r.top - wrapRect.top + r.height * 0.48,
      };
    };

    const progress = Math.min(1, s.questionElapsedMs / Math.max(1, s.cpuPlannedDelayMs));
    const aimThreshold = 0.78;
    const isAiming = progress >= aimThreshold && Boolean(s.cpuPlannedCardId);

    let targetX = this.cpuHandX;
    let targetY = this.cpuHandY;

    if (isAiming && s.cpuPlannedCardId) {
      const chosenEl = wrap.querySelector<HTMLElement>(`.torifuda[data-card-id="${s.cpuPlannedCardId}"]`);
      const pt = getCardPoint(chosenEl ?? cards[0]);
      targetX = pt.x;
      targetY = pt.y;
      hand.classList.add('is-aiming');
    } else {
      const wanderProgress = progress / aimThreshold;
      const wpSlot = Math.min(
        this.cpuHandWaypoints.length - 1,
        Math.max(0, Math.floor(wanderProgress * this.cpuHandWaypoints.length)),
      );
      const cardEl = cards[this.cpuHandWaypoints[wpSlot]] ?? cards[0];
      const pt = getCardPoint(cardEl);
      targetX = pt.x + Math.sin(s.questionElapsedMs * 0.0045) * 14;
      targetY = pt.y + Math.cos(s.questionElapsedMs * 0.0033) * 10;
      hand.classList.remove('is-aiming');
    }

    const speed = isAiming ? 8.5 : 4.2;
    const alpha = 1 - Math.exp(-speed * (Math.max(dtMs, 16) / 1000));
    this.cpuHandX += (targetX - this.cpuHandX) * alpha;
    this.cpuHandY += (targetY - this.cpuHandY) * alpha;

    hand.style.transform = `translate3d(${this.cpuHandX.toFixed(1)}px, ${this.cpuHandY.toFixed(1)}px, 0)`;
    hand.classList.add('is-visible');
  }

  private onEngineStateChange(): void {
    const s = this.engine.state;
    const fb = s?.lastFeedback;
    if (
      s &&
      s.questionResolved &&
      fb &&
      (fb.outcome === 'p1_correct' || fb.outcome === 'p2_correct')
    ) {
      const key = `${s.round}:${s.questionIndex}:${fb.outcome}:${fb.correctCardId}`;
      if (this.lastCelebratedKey !== key) {
        this.lastCelebratedKey = key;
        const winner = fb.winner ?? (fb.outcome === 'p2_correct' ? 'p2' : 'p1');
        const streak = fb.streak ?? 1;
        this.triggerCorrectCelebration(winner, fb.correctCardId, streak, s.mode === '2p');
      }
    } else if (!s || !s.questionResolved) {
      this.celebrationRemainingMs = 0;
      this.calloutPos = null;
    }
    this.render();
  }

  private triggerCorrectCelebration(
    winner: 'p1' | 'p2',
    cardId: string,
    streak: number,
    is2P: boolean,
  ): void {
    const cardEl = this.root.querySelector<HTMLElement>(
      `[data-action="tap-card"][data-player="${winner}"][data-card-id="${cardId}"]`,
    );
    const cardData = getCardById(cardId);
    const domainColor = cardData ? DOMAINS[cardData.domains[0]]?.color : undefined;

    let cx = window.innerWidth * (is2P ? (winner === 'p1' ? 0.24 : 0.76) : 0.5);
    let cy = window.innerHeight * 0.55;
    let cw = 140;
    let ch = 150;

    if (cardEl) {
      const r = cardEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
        cw = r.width;
        ch = r.height;
      }
      if (!is2P) {
        const wrap = this.root.querySelector<HTMLElement>('.battle-board-wrap');
        if (wrap) {
          const wr = wrap.getBoundingClientRect();
          if (wr.width > 0 && wr.height > 0) {
            const rawX = ((cx - wr.left) / wr.width) * 100;
            const rawY = ((cy - wr.top) / wr.height) * 100;
            this.calloutPos = {
              xPct: Math.max(20, Math.min(80, Math.round(rawX))),
              yPct: Math.max(20, Math.min(78, Math.round(rawY))),
            };
          }
        }
      }
    } else if (!is2P) {
      this.calloutPos = { xPct: 50, yPct: 45 };
    }

    this.fx.burstCardCorrect({
      x: cx,
      y: cy,
      width: cw,
      height: ch,
      player: winner,
      streak,
      is2P,
      domainColor,
    });

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(streak >= 2 ? [16, 26, 22] : 15);
      } catch {
        // Ignore unsupported vibration errors
      }
    }

    this.celebrationRemainingMs = streak >= 3 ? 720 : 600;
  }

  private getUiContext(): UiContext {
    return {
      screen: this.screen,
      storage: this.storage,
      battle: this.engine.state,
      setupFilters: this.setupFilters,
      setupMode: this.setupMode,
      setupCpuLevel: this.setupCpuLevel,
      setupRounds: this.setupRounds,
      encyclopediaFilters: this.encyclopediaFilters,
      selectedCardId: this.selectedCardId,
      reviewFilters: this.reviewFilters,
      printFilters: this.printFilters,
      printMode: this.printMode,
      muted: this.sound.isMuted(),
      showResetConfirm: this.showResetConfirm,
      celebrating: this.celebrationRemainingMs > 0,
      calloutPos: this.calloutPos,
    };
  }

  private render(): void {
    this.root.innerHTML = renderApp(this.getUiContext());
    this.syncGameHandle();
  }

  private bindEvents(): void {
    // Use pointerdown for ultra-responsive simultaneous 2P card tapping
    this.root.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action="tap-card"]');
      if (target && !target.hasAttribute('disabled')) {
        e.preventDefault();
        const player = (target.dataset.player === 'p2' ? 'p2' : 'p1') as 'p1' | 'p2';
        const cardId = target.dataset.cardId;
        if (cardId) {
          this.engine.handleTap(player, cardId, e.timeStamp || performance.now());
        }
      }
    });

    this.root.addEventListener('click', (e) => {
      this.sound.unlock();
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action], [data-filter-scope]');
      if (!el) return;

      // Filter chip clicks
      const scope = el.dataset.filterScope;
      const key = el.dataset.filterKey as keyof FilterCriteria | undefined;
      const val = el.dataset.filterVal;
      if (scope && key && val !== undefined && el.tagName !== 'SELECT') {
        this.sound.playTap();
        this.updateFilter(scope, key, val);
        return;
      }

      const action = el.dataset.action;
      if (!action || action === 'tap-card') return;

      // Backdrop close check
      if (action === 'close-modal-backdrop' && e.target !== el) return;

      this.sound.playTap();
      this.handleAction(action, el);
    });

    this.root.addEventListener('change', (e) => {
      const sel = (e.target as HTMLElement | null)?.closest<HTMLSelectElement>('select[data-filter-scope]');
      if (!sel) return;
      const scope = sel.dataset.filterScope;
      const key = sel.dataset.filterKey as keyof FilterCriteria | undefined;
      if (scope && key) {
        this.sound.playTap();
        this.updateFilter(scope, key, sel.value);
      }
    });

    // Keyboard shortcuts (1-8 to tap cards in 1P battle, Enter/Space to advance feedback)
    window.addEventListener('keydown', (e) => {
      if (this.screen === 'battle' || this.screen === 'reviewBattle') {
        const s = this.engine.state;
        if (!s) return;
        if (s.questionResolved && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          if (this.celebrationRemainingMs > 0) {
            this.celebrationRemainingMs = 0;
            this.render();
          } else {
            this.advanceBattleStep();
          }
          return;
        }
        if (!s.questionResolved && s.mode === 'cpu') {
          const num = parseInt(e.key, 10);
          if (num >= 1 && num <= 8 && s.boardCardIds[num - 1]) {
            this.engine.handleTap('p1', s.boardCardIds[num - 1], performance.now());
          }
        }
      }
    });
  }

  private updateFilter(scope: string, key: keyof FilterCriteria, rawVal: string): void {
    const parsedVal = key === 'grade' && rawVal !== 'all' ? Number(rawVal) : rawVal;
    const target: FilterCriteria =
      scope === 'setup'
        ? this.setupFilters
        : scope === 'zukan'
          ? this.encyclopediaFilters
          : scope === 'review'
            ? this.reviewFilters
            : this.printFilters;

    if (key === 'grade') target.grade = parsedVal as number | 'all';
    else if (key === 'domain') target.domain = parsedVal as DomainCode | 'all';
    else if (key === 'category') target.category = parsedVal as CategoryId | 'all';
    else if (key === 'difficulty') target.difficulty = parsedVal as Difficulty | 'all';

    if (scope === 'setup') {
      this.storage.data.settings.lastFilters = { ...this.setupFilters };
      void this.storage.persist();
    }
    this.render();
  }

  private handleAction(action: string, el: HTMLElement): void {
    switch (action) {
      case 'goto-title':
        this.selectedCardId = null;
        this.showResetConfirm = false;
        this.screen = 'title';
        this.render();
        break;
      case 'goto-setup':
        this.screen = 'setup';
        this.render();
        break;
      case 'quick-play':
        this.setupFilters = { ...DEFAULT_FILTERS };
        this.setupMode = 'cpu';
        this.setupCpuLevel = 'beginner';
        this.setupRounds = DEFAULT_ROUNDS;
        this.startConfiguredBattle();
        break;
      case 'goto-encyclopedia':
        this.selectedCardId = null;
        this.screen = 'encyclopedia';
        this.render();
        break;
      case 'goto-review':
        this.screen = 'review';
        this.render();
        break;
      case 'goto-print':
        this.screen = 'print';
        this.render();
        break;
      case 'toggle-mute': {
        const muted = this.sound.toggleMute();
        this.storage.data.settings.muted = muted;
        void this.storage.persist();
        this.render();
        break;
      }
      case 'set-mode': {
        const mode = el.dataset.mode === '2p' ? '2p' : 'cpu';
        this.setupMode = mode;
        this.storage.data.settings.lastMode = mode;
        void this.storage.persist();
        this.render();
        break;
      }
      case 'set-cpu': {
        const lvl = el.dataset.cpu as CpuLevel;
        if (lvl === 'beginner' || lvl === 'intermediate' || lvl === 'advanced') {
          this.setupCpuLevel = lvl;
          this.storage.data.settings.lastCpuLevel = lvl;
          void this.storage.persist();
          this.render();
        }
        break;
      }
      case 'set-rounds': {
        const r = Number(el.dataset.rounds);
        if (r === 1 || r === 3 || r === 5) {
          this.setupRounds = r;
          this.storage.data.settings.lastRounds = r;
          void this.storage.persist();
          this.render();
        }
        break;
      }
      case 'start-battle':
        this.startConfiguredBattle();
        break;
      case 'rematch':
        if (this.engine.state?.isReviewMode) {
          this.startReviewSession();
        } else {
          this.startConfiguredBattle();
        }
        break;
      case 'next-question':
        this.advanceBattleStep();
        break;
      case 'next-round':
        this.engine.startNextRound();
        this.screen = 'battle';
        this.render();
        break;
      case 'zukan-status': {
        const st = el.dataset.status as 'all' | 'discovered' | 'undiscovered' | 'favorite';
        if (st) {
          this.encyclopediaFilters.status = st;
          this.render();
        }
        break;
      }
      case 'open-card':
        this.selectedCardId = el.dataset.cardId ?? null;
        this.render();
        break;
      case 'close-card':
      case 'close-modal-backdrop':
        this.selectedCardId = null;
        this.render();
        break;
      case 'toggle-fav': {
        const cid = el.dataset.cardId;
        if (cid) {
          this.storage.toggleFavorite(cid);
          this.render();
        }
        break;
      }
      case 'start-review-battle':
        this.startReviewSession();
        break;
      case 'set-print-mode': {
        const pm = el.dataset.printMode as PrintMode | undefined;
        if (pm) {
          this.printMode = pm;
          this.render();
        }
        break;
      }
      case 'do-print':
        window.print();
        break;
      case 'ask-reset':
        this.showResetConfirm = true;
        this.render();
        break;
      case 'cancel-reset':
        this.showResetConfirm = false;
        this.render();
        break;
      case 'confirm-reset':
        void this.storage.resetAll().then(() => {
          this.showResetConfirm = false;
          this.setupFilters = { ...DEFAULT_FILTERS };
          this.setupMode = 'cpu';
          this.setupCpuLevel = 'beginner';
          this.setupRounds = DEFAULT_ROUNDS;
          this.render();
        });
        break;
    }
  }

  private startConfiguredBattle(): void {
    const matched = filterCards(this.setupFilters, ALL_CARDS);
    if (matched.length < 8) return;
    this.celebrationRemainingMs = 0;
    this.calloutPos = null;
    this.lastCelebratedKey = null;
    this.fx.clear();
    const ok = this.engine.startBattle(matched, this.setupMode, this.setupCpuLevel, this.setupRounds);
    if (ok) {
      this.screen = 'battle';
      this.render();
    }
  }

  private startReviewSession(): void {
    const weak = getWeakCards(this.storage, this.reviewFilters).map((w) => w.card);
    if (weak.length === 0) return;
    this.celebrationRemainingMs = 0;
    this.calloutPos = null;
    this.lastCelebratedKey = null;
    this.fx.clear();
    const ok = this.engine.startReviewBattle(weak);
    if (ok) {
      this.screen = 'reviewBattle';
      this.render();
    }
  }

  private advanceBattleStep(): void {
    this.celebrationRemainingMs = 0;
    this.calloutPos = null;
    const next = this.engine.nextStep();
    if (next === 'roundResult') {
      this.screen = 'roundResult';
      this.render();
    } else if (next === 'finalResult') {
      this.screen = 'finalResult';
      this.render();
    } else {
      this.render();
    }
  }

  private registerGameHandle(): void {
    const handle: GameHandle = {
      state: {
        screen: 'title',
        appScreen: this.screen,
        score: 0,
        lives: DEFAULT_ROUNDS,
        round: 1,
        maxRounds: DEFAULT_ROUNDS,
        p2Score: 0,
        discoveredCount: 0,
        totalCards: ALL_CARDS.length,
        player: { x: 0, y: 0 },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const stepMs = (seconds * 1000) / steps;
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(stepMs);
        }
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
        this.lastTs = performance.now();
      },
      getCards: () => ALL_CARDS,
      getBattleState: () => this.engine.state,
      startQuickBattle: (
        mode: BattleMode = 'cpu',
        cpuLevel: CpuLevel = 'beginner',
        maxRounds: RoundCount = DEFAULT_ROUNDS,
      ) => {
        this.setupFilters = { ...DEFAULT_FILTERS };
        this.setupMode = mode;
        this.setupCpuLevel = cpuLevel;
        this.setupRounds = maxRounds;
        this.startConfiguredBattle();
      },
    };
    window.game = handle;
  }

  private syncGameHandle(): void {
    if (!window.game) return;
    const mappedScreen: 'title' | 'playing' | 'gameover' =
      this.screen === 'battle' || this.screen === 'reviewBattle' || this.screen === 'roundResult'
        ? 'playing'
        : this.screen === 'finalResult'
          ? 'gameover'
          : 'title';

    window.game.state = {
      screen: mappedScreen,
      appScreen: this.screen,
      score: this.engine.state?.p1Score ?? 0,
      lives: this.engine.state ? Math.max(0, this.engine.state.maxRounds - this.engine.state.round + 1) : this.setupRounds,
      round: this.engine.state?.round ?? 1,
      maxRounds: this.engine.state?.maxRounds ?? this.setupRounds,
      p2Score: this.engine.state?.p2Score ?? 0,
      discoveredCount: this.storage.getDiscoveredCount(),
      totalCards: ALL_CARDS.length,
      player: { x: this.engine.state?.questionIndex ?? 0, y: this.engine.state?.round ?? 0 },
    };
  }
}

const app = new RikarutaApp();
void app.boot();
