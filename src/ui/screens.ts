import { renderCardImage } from '../data/cardArt';
import { ALL_CARDS, filterCards, getCardById } from '../data/cards';
import {
  CATEGORIES,
  CATEGORY_LIST,
  CPU_CONFIGS,
  DIFFICULTY_LABELS,
  DOMAIN_LIST,
  DOMAINS,
  formatGrades,
  MASTERY_LABELS,
  QUESTION_TYPE_LABELS,
} from '../data/curriculum';
import { generatePrintHtml, type PrintMode } from '../printEngine';
import { getWeakCards } from '../reviewEngine';
import type { StorageManager } from '../storage';
import type {
  BattleMode,
  BattleState,
  CardData,
  CpuLevel,
  FilterCriteria,
  RoundCount,
  ScreenId,
} from '../types';

export interface UiContext {
  screen: ScreenId;
  storage: StorageManager;
  battle: BattleState | null;
  setupFilters: FilterCriteria;
  setupMode: BattleMode;
  setupCpuLevel: CpuLevel;
  setupRounds: RoundCount;
  encyclopediaFilters: FilterCriteria & { status: 'all' | 'discovered' | 'undiscovered' | 'favorite' };
  selectedCardId: string | null;
  reviewFilters: FilterCriteria;
  printFilters: FilterCriteria;
  printMode: PrintMode;
  muted: boolean;
  showResetConfirm: boolean;
  celebrating: boolean;
  calloutPos: { xPct: number; yPct: number } | null;
}

function renderTopNav(titleRuby: string, muted: boolean, extraRight = ''): string {
  return `
    <header class="app-topbar">
      <div class="topbar-left">
        <button class="btn-icon" data-action="goto-title" aria-label="トップへもどる">🏠 <span class="hide-sm">トップ</span></button>
        <h2 class="topbar-title">${titleRuby}</h2>
      </div>
      <div class="topbar-right">
        ${extraRight}
        <button class="btn-icon" data-action="toggle-mute" aria-label="おんせいオンオフ">${muted ? '🔇' : '🔊'}</button>
      </div>
    </header>
  `;
}

function renderTitleScreen(ctx: UiContext): string {
  const discovered = ctx.storage.getDiscoveredCount();
  const total = ALL_CARDS.length;
  const weakCount = getWeakCards(ctx.storage, { grade: 'all', domain: 'all', category: 'all', difficulty: 'all' }).length;
  const br = ctx.storage.data.battleRecords;

  return `
    <div class="screen screen-title">
      <div class="title-top-actions">
        <div class="stat-pill">📖 <ruby>図鑑<rt>ずかん</rt></ruby> <strong>${discovered} / ${total}</strong></div>
        <div class="stat-pill">🏆 <ruby>勝利<rt>しょうり</rt></ruby> <strong>${br.wins}</strong></div>
        <button class="btn-icon" data-action="toggle-mute" aria-label="おと">${ctx.muted ? '🔇 おとOFF' : '🔊 おとON'}</button>
      </div>

      <div class="title-hero">
        <div class="title-badge">小学生 3〜6年生 <ruby>理科<rt>りか</rt></ruby>カードバトル</div>
        <h1 class="title-logo">リかるた</h1>
        <p class="title-sub"><ruby>遊<rt>あそ</rt></ruby>んで<ruby>覚<rt>おぼ</rt></ruby>える。<ruby>理科<rt>りか</rt></ruby>がつながる。</p>
        <div class="tt-guide"><img src="https://tt-sensei.github.io/navi-character-/assets/web/characters/sora/expressions/01-normal-smile.webp" alt="" onerror="this.style.display='none'"><span>そらだよ。読み札を聞いて、合う取り札をすばやく取ろう。まちがえたカードはおさらいで克服できるよ。</span></div>
        <div class="tt-pills"><span>小学3〜6年生 理科</span><span>TT-sensei</span></div>
      </div>

      <div class="title-menu-grid">
        <button class="menu-card menu-card--primary" data-action="goto-setup">
          <div class="menu-card-icon">🎴</div>
          <div class="menu-card-body">
            <div class="menu-card-title">かるた<ruby>対戦<rt>たいせん</rt></ruby></div>
            <div class="menu-card-desc">CPU3だんかい・2人たいせん（1・3・5かいせん）</div>
          </div>
          <div class="menu-card-arrow">▶</div>
        </button>

        <button class="menu-card menu-card--zukan" data-action="goto-encyclopedia">
          <div class="menu-card-icon">📖</div>
          <div class="menu-card-body">
            <div class="menu-card-title"><ruby>理科図鑑<rt>りかずかん</rt></ruby></div>
            <div class="menu-card-desc">あつめたカード：${discovered} / ${total}<ruby>枚<rt>まい</rt></ruby></div>
          </div>
          <div class="menu-card-arrow">▶</div>
        </button>

        <button class="menu-card menu-card--review" data-action="goto-review">
          <div class="menu-card-icon">🔁</div>
          <div class="menu-card-body">
            <div class="menu-card-title">おさらい</div>
            <div class="menu-card-desc">${weakCount > 0 ? `<ruby>苦手<rt>にがて</rt></ruby>カード ${weakCount}<ruby>枚<rt>まい</rt></ruby>にちょうせん！` : 'まちがえたカードをふくしゅう'}</div>
          </div>
          <div class="menu-card-arrow">▶</div>
        </button>

        <button class="menu-card menu-card--print" data-action="goto-print">
          <div class="menu-card-icon">🖨️</div>
          <div class="menu-card-body">
            <div class="menu-card-title"><ruby>印刷<rt>いんさつ</rt></ruby>（A4）</div>
            <div class="menu-card-desc"><ruby>取<rt>と</rt></ruby>り<ruby>札<rt>ふだ</rt></ruby>・<ruby>読<rt>よ</rt></ruby>み<ruby>札<rt>ふだ</rt></ruby>・<ruby>図鑑<rt>ずかん</rt></ruby>シート</div>
          </div>
          <div class="menu-card-arrow">▶</div>
        </button>
      </div>

      <div class="title-footer">
        <button class="btn-quick-play" data-action="quick-play" id="start-btn">⚡ すぐにあそぶ（全学年・CPU初級）</button>
        <button class="btn-text-danger" data-action="ask-reset">きろくをリセット</button>
      </div>

      ${
        ctx.showResetConfirm
          ? `
        <div class="modal-backdrop">
          <div class="modal-card modal-card--sm">
            <h3>きろくをすべてけしますか？</h3>
            <p><ruby>図鑑<rt>ずかん</rt></ruby>のとうろくや、おさらい・たいせんのきろくがすべてしょきかされます。</p>
            <div class="modal-actions">
              <button class="btn-secondary" data-action="cancel-reset">やめる</button>
              <button class="btn-danger" data-action="confirm-reset">リセットする</button>
            </div>
          </div>
        </div>
      `
          : ''
      }
    </div>
  `;
}

function renderFilterChips(
  filters: FilterCriteria,
  prefix: 'setup' | 'zukan' | 'review' | 'print',
  showDifficulty = true,
): string {
  const grades: Array<number | 'all'> = ['all', 3, 4, 5, 6];
  return `
    <div class="filter-group">
      <div class="filter-row">
        <span class="filter-label"><ruby>学年<rt>がくねん</rt></ruby></span>
        <div class="chip-list">
          ${grades
            .map(
              (g) => `
            <button class="chip ${filters.grade === g ? 'is-active' : ''}" data-filter-scope="${prefix}" data-filter-key="grade" data-filter-val="${g}">
              ${g === 'all' ? '全学年' : `${g}年`}
            </button>
          `,
            )
            .join('')}
        </div>
      </div>

      <div class="filter-row">
        <span class="filter-label"><ruby>領域<rt>りょういき</rt></ruby></span>
        <div class="chip-list">
          <button class="chip ${filters.domain === 'all' ? 'is-active' : ''}" data-filter-scope="${prefix}" data-filter-key="domain" data-filter-val="all">全部</button>
          ${DOMAIN_LIST.map(
            (d) => `
            <button class="chip chip--domain ${filters.domain === d.code ? 'is-active' : ''}" style="--chip-color:${d.color};" data-filter-scope="${prefix}" data-filter-key="domain" data-filter-val="${d.code}">
              ${d.icon} ${d.code}:${d.shortName}
            </button>
          `,
          ).join('')}
        </div>
      </div>

      <div class="filter-row">
        <span class="filter-label">カテゴリー</span>
        <select class="filter-select" data-filter-scope="${prefix}" data-filter-key="category">
          <option value="all" ${filters.category === 'all' ? 'selected' : ''}>すべて（10カテゴリー）</option>
          ${CATEGORY_LIST.map(
            (cat) => `
            <option value="${cat.id}" ${filters.category === cat.id ? 'selected' : ''}>${cat.icon} ${cat.name}</option>
          `,
          ).join('')}
        </select>
        ${
          showDifficulty
            ? `
          <span class="filter-label" style="margin-left:8px;"><ruby>難易度<rt>なんいど</rt></ruby></span>
          <div class="chip-list">
            <button class="chip ${filters.difficulty === 'all' ? 'is-active' : ''}" data-filter-scope="${prefix}" data-filter-key="difficulty" data-filter-val="all">すべて</button>
            ${(['basic', 'standard', 'advanced'] as const)
              .map(
                (diff) => `
              <button class="chip ${filters.difficulty === diff ? 'is-active' : ''}" data-filter-scope="${prefix}" data-filter-key="difficulty" data-filter-val="${diff}">
                ${DIFFICULTY_LABELS[diff].ruby}
              </button>
            `,
              )
              .join('')}
          </div>
        `
            : ''
        }
      </div>
    </div>
  `;
}

function renderSetupScreen(ctx: UiContext): string {
  const matched = filterCards(ctx.setupFilters);
  const canStart = matched.length >= 8;

  return `
    <div class="screen screen-setup">
      ${renderTopNav('かるた<ruby>対戦<rt>たいせん</rt></ruby>のじゅんび', ctx.muted)}
      <div class="setup-body">
        <section class="panel setup-panel">
          <div class="panel-header">
            <h3>1. <ruby>出題<rt>しゅつだい</rt></ruby>じょうけんをえらぶ</h3>
            <span class="count-badge ${canStart ? 'is-ok' : 'is-warn'}">
              たいしょう：<strong>${matched.length}</strong><ruby>枚<rt>まい</rt></ruby>
            </span>
          </div>
          ${renderFilterChips(ctx.setupFilters, 'setup', true)}
          ${
            !canStart
              ? `<div class="warn-banner">⚠️ 対象カードが8<ruby>枚<rt>まい</rt></ruby>より少ないため開始できません（現在 ${matched.length}枚）。学年や領域を「全部」などに広げてね！</div>`
              : ''
          }
        </section>

        <section class="panel setup-panel">
          <div class="panel-header">
            <h3>2. <ruby>対戦<rt>たいせん</rt></ruby>あいて・<ruby>回数<rt>かいすう</rt></ruby>をえらぶ</h3>
          </div>
          <div class="mode-toggle-row">
            <button class="mode-card ${ctx.setupMode === 'cpu' ? 'is-active' : ''}" data-action="set-mode" data-mode="cpu">
              <span class="mode-icon">🤖</span>
              <div>
                <strong>1人でCPU<ruby>対戦<rt>たいせん</rt></ruby></strong>
                <div class="mode-sub">初級・中級・上級としょうぶ！</div>
              </div>
            </button>
            <button class="mode-card ${ctx.setupMode === '2p' ? 'is-active' : ''}" data-action="set-mode" data-mode="2p">
              <span class="mode-icon">👥</span>
              <div>
                <strong>2人で<ruby>同時<rt>どうじ</rt></ruby><ruby>対戦<rt>たいせん</rt></ruby></strong>
                <div class="mode-sub">ひとつの画面で早おし勝負！</div>
              </div>
            </button>
          </div>

          ${
            ctx.setupMode === 'cpu'
              ? `
            <div class="cpu-level-row">
              ${(['beginner', 'intermediate', 'advanced'] as CpuLevel[])
                .map((lvl) => {
                  const cfg = CPU_CONFIGS[lvl];
                  return `
                    <button class="cpu-card ${ctx.setupCpuLevel === lvl ? 'is-active' : ''}" data-action="set-cpu" data-cpu="${lvl}">
                      <div class="cpu-stars">${cfg.stars}</div>
                      <div class="cpu-name">${cfg.ruby}</div>
                      <div class="cpu-desc">${cfg.description}</div>
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
              : `<div class="two-p-hint">📱 タブレットを横にして、左が<strong>1P（青）</strong>、右が<strong>2P（赤）</strong>で同時にタップしよう！</div>`
          }

          <div class="round-select-block">
            <div class="round-select-label"><ruby>試合<rt>しあい</rt></ruby>のながさ（1<ruby>回戦<rt>かいせん</rt></ruby>＝8もん）</div>
            <div class="round-select-row" role="radiogroup" aria-label="回戦数">
              ${(
                [
                  [1, 'さくっと 8もん'],
                  [3, 'おすすめ 24もん'],
                  [5, 'じっくり 40もん'],
                ] as const
              )
                .map(
                  ([count, desc]) => `
                <button
                  class="round-card ${ctx.setupRounds === count ? 'is-active' : ''}"
                  data-action="set-rounds"
                  data-rounds="${count}"
                  aria-pressed="${ctx.setupRounds === count ? 'true' : 'false'}"
                >
                  <div class="round-card-title">${count}<ruby>回戦<rt>かいせん</rt></ruby></div>
                  <div class="round-card-sub">${desc}</div>
                </button>
              `,
                )
                .join('')}
            </div>
          </div>
        </section>

        <div class="setup-cta-bar">
          <button class="btn-primary btn-lg" data-action="start-battle" ${canStart ? '' : 'disabled'}>
            🎴 <ruby>対戦<rt>たいせん</rt></ruby>スタート！（${ctx.setupRounds}<ruby>回戦<rt>かいせん</rt></ruby>）
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderTorifudaCard(
  card: CardData,
  player: 'p1' | 'p2',
  lockedOut: boolean,
  state: BattleState,
  celebrating: boolean,
): string {
  const domain = DOMAINS[card.domains[0]];
  const cat = CATEGORIES[card.categories[0]];
  const isCorrectCard = state.questionResolved && state.currentQuestion?.answer === card.id;
  const isPlayerCorrectOutcome =
    state.lastFeedback?.outcome === 'p1_correct' || state.lastFeedback?.outcome === 'p2_correct';
  const isWinningPlayerCard =
    isCorrectCard &&
    isPlayerCorrectOutcome &&
    (state.mode === 'cpu' || state.lastFeedback?.winner === player);
  const isComboWin = isWinningPlayerCard && (state.lastFeedback?.streak ?? 1) >= 2;
  const isDimmed =
    celebrating &&
    isPlayerCorrectOutcome &&
    !isWinningPlayerCard;
  const isWrongHighlight =
    state.lastFeedback &&
    state.lastFeedback.selectedCardId === card.id &&
    state.lastFeedback.correctCardId !== card.id;

  const classes = [
    'torifuda',
    isCorrectCard ? 'is-correct' : '',
    isWinningPlayerCard ? 'is-correct-celebrate' : '',
    isComboWin ? 'is-combo-celebrate' : '',
    isDimmed ? 'is-dimmed' : '',
    isWrongHighlight ? 'is-wrong' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `
    <button
      class="${classes}"
      style="--domain-color:${domain.color}; --domain-bg:${domain.lightBg};"
      data-action="tap-card"
      data-player="${player}"
      data-card-id="${card.id}"
      ${lockedOut || state.questionResolved ? 'disabled' : ''}
    >
      <div class="torifuda-header">
        <span class="torifuda-domain">${domain.icon} ${domain.code}</span>
        <span class="torifuda-grade">${formatGrades(card.grades)}</span>
      </div>
      <div class="torifuda-art">${renderCardImage(card.id, card.name)}</div>
      <div class="torifuda-name">${card.nameRuby}</div>
      <div class="torifuda-cat">${cat.icon} ${cat.name}</div>
    </button>
  `;
}

function renderBattleScreen(ctx: UiContext): string {
  const s = ctx.battle;
  if (!s || !s.currentQuestion) return '';
  const q = s.currentQuestion;
  const qType = QUESTION_TYPE_LABELS[q.type];
  const remaining = s.questionsPerRound - s.questionIndex;
  const boardCards = s.boardCardIds.map((id) => getCardById(id)).filter((c): c is CardData => Boolean(c));
  const correctCard = getCardById(q.answer);

  const isPlayerCorrect =
    s.questionResolved &&
    (s.lastFeedback?.outcome === 'p1_correct' || s.lastFeedback?.outcome === 'p2_correct');
  const winPlayer = s.lastFeedback?.winner;
  const winStreak = s.lastFeedback?.streak ?? 1;
  const cheerText = s.lastFeedback?.cheerText ?? 'せいかい！';
  const isCelebrating = ctx.celebrating && isPlayerCorrect;

  const cpuRatio =
    s.mode === 'cpu' && !s.isReviewMode && !s.cpuActed && !s.questionResolved
      ? Math.min(100, Math.round((s.questionElapsedMs / Math.max(1, s.cpuPlannedDelayMs)) * 100))
      : 0;

  const feedbackOverlay =
    s.questionResolved && !isCelebrating && s.lastFeedback && correctCard
      ? `
      <div class="feedback-overlay">
        <div class="feedback-card feedback-card--${s.lastFeedback.outcome} ${isPlayerCorrect ? 'feedback-card--celebrate' : ''}">
          <div class="feedback-headline">
            <span class="feedback-headline-text">${isPlayerCorrect ? '🎉 ' : ''}${s.lastFeedback.message}</span>
            <div class="feedback-badges">
              ${isPlayerCorrect && winStreak >= 2 ? `<span class="combo-badge">🔥 ${winStreak}れんぞく！</span>` : ''}
              ${s.lastFeedback.newlyDiscovered ? '<span class="new-zukan-badge">✨ 図鑑に登録！</span>' : ''}
            </div>
          </div>
          <div class="feedback-content">
            <div class="feedback-art ${isPlayerCorrect ? 'feedback-art--celebrate' : ''}">${renderCardImage(correctCard.id, correctCard.name)}</div>
            <div class="feedback-info">
              <div class="feedback-name">${correctCard.nameRuby} <span class="feedback-reading">（${correctCard.reading}）</span></div>
              <p class="feedback-exp">${correctCard.explanationRuby}</p>
              <p class="feedback-func"><strong>はたらき：</strong>${correctCard.function}</p>
            </div>
          </div>
          <button class="btn-primary btn-next" data-action="next-question">
            ${s.questionIndex + 1 < s.questionsPerRound ? 'つぎのもんだいへ ▶' : s.round < s.maxRounds ? 'ラウンド結果を見る ▶' : 'そうごう結果を見る 🏆'}
          </button>
        </div>
      </div>
    `
      : '';

  if (s.mode === '2p') {
    const p1Win = isCelebrating && winPlayer === 'p1';
    const p2Win = isCelebrating && winPlayer === 'p2';
    const render2PCallout = (player: 'p1' | 'p2') => `
      <div class="correct-callout-2p" aria-live="polite">
        <div class="callout-pill callout-pill--${player} ${winStreak >= 2 ? 'callout-pill--combo' : ''}">
          <div class="callout-main">${winStreak >= 2 ? '🔥 ' : '✨ '}${cheerText}</div>
          <div class="callout-sub">
            <span class="callout-pts">＋1てん</span>
            ${s.lastFeedback?.newlyDiscovered ? '<span class="callout-new">✨ ずかんNEW!</span>' : ''}
          </div>
        </div>
      </div>
    `;

    return `
      <div class="screen screen-battle screen-battle--2p">
        <div class="two-p-tabletop">
          <div class="player-zone player-zone--p1 ${s.p1LockedOut ? 'is-locked' : ''} ${p1Win ? 'is-zone-win' : ''}">
            <div class="player-zone-rotator">
              <div class="player-zone-stage">
                <div class="zone-header">
                  <span class="zone-title">1P（あお）</span>
                  <div class="zone-header-right">
                    ${s.p1Streak >= 2 ? `<span class="zone-streak">🔥${s.p1Streak}れんぞく</span>` : ''}
                    ${s.p1LockedOut ? '<span class="lock-tag">おてつき！</span>' : ''}
                    <span class="zone-score zone-score--p1 ${p1Win ? 'is-score-pop' : ''}">${s.p1Score}てん</span>
                  </div>
                </div>
                <div class="card-grid card-grid--2p">
                  ${boardCards.map((c) => renderTorifudaCard(c, 'p1', s.p1LockedOut, s, isCelebrating)).join('')}
                </div>
                ${p1Win ? render2PCallout('p1') : ''}
              </div>
            </div>
          </div>

          <div class="two-p-center">
            <div class="two-p-center-top">
              <div class="two-p-center-meta">
                <span class="round-pill">R${s.round}/${s.maxRounds}</span>
                <span class="remain-pill">のこり${remaining}</span>
              </div>
              <div class="hud-btns">
                <button class="btn-icon-sm" data-action="toggle-mute" aria-label="おと">${ctx.muted ? '🔇' : '🔊'}</button>
                <button class="btn-icon-sm" data-action="goto-title" aria-label="もどる">🏠</button>
              </div>
            </div>

            <div class="two-p-yomifuda-dual">
              <div class="yomifuda-face-slot yomifuda-face-slot--p1 ${p1Win ? 'is-slot-win' : ''}">
                <div class="yomifuda-face-card">
                  <div class="yomifuda-face-head">
                    <span class="qtype-badge">${qType.badge}</span>
                    <span class="face-player-pill face-player-pill--p1">1P</span>
                  </div>
                  <div class="yomifuda-face-text">「${q.textRuby}」</div>
                </div>
              </div>
              <div class="yomifuda-face-slot yomifuda-face-slot--p2 ${p2Win ? 'is-slot-win' : ''}">
                <div class="yomifuda-face-card">
                  <div class="yomifuda-face-head">
                    <span class="qtype-badge">${qType.badge}</span>
                    <span class="face-player-pill face-player-pill--p2">2P</span>
                  </div>
                  <div class="yomifuda-face-text">「${q.textRuby}」</div>
                </div>
              </div>
            </div>
          </div>

          <div class="player-zone player-zone--p2 ${s.p2LockedOut ? 'is-locked' : ''} ${p2Win ? 'is-zone-win' : ''}">
            <div class="player-zone-rotator">
              <div class="player-zone-stage">
                <div class="zone-header">
                  <span class="zone-title">2P（あか）</span>
                  <div class="zone-header-right">
                    ${s.p2Streak >= 2 ? `<span class="zone-streak">🔥${s.p2Streak}れんぞく</span>` : ''}
                    ${s.p2LockedOut ? '<span class="lock-tag">おてつき！</span>' : ''}
                    <span class="zone-score zone-score--p2 ${p2Win ? 'is-score-pop' : ''}">${s.p2Score}てん</span>
                  </div>
                </div>
                <div class="card-grid card-grid--2p">
                  ${boardCards.map((c) => renderTorifudaCard(c, 'p2', s.p2LockedOut, s, isCelebrating)).join('')}
                </div>
                ${p2Win ? render2PCallout('p2') : ''}
              </div>
            </div>
          </div>
        </div>

        ${feedbackOverlay}
      </div>
    `;
  }

  // 1P vs CPU or Review mode
  const calloutX = ctx.calloutPos?.xPct ?? 50;
  const calloutY = ctx.calloutPos?.yPct ?? 45;

  return `
    <div class="screen screen-battle">
      <header class="battle-hud">
        <div class="battle-meta">
          <span class="round-pill">${s.isReviewMode ? '🔁 おさらい' : `ROUND ${s.round} / ${s.maxRounds}`}</span>
          <span class="remain-pill">のこり ${remaining}もん</span>
          ${s.p1Streak >= 2 ? `<span class="streak-pill ${isCelebrating ? 'is-score-pop' : ''}">🔥 ${s.p1Streak}れんぞく</span>` : ''}
        </div>

        <div class="battle-scores">
          <div class="score-box score-box--p1 ${isCelebrating ? 'is-score-pop' : ''}">
            <span class="score-label">あなた</span>
            <span class="score-val">${s.p1Score}</span>
          </div>
          ${
            !s.isReviewMode
              ? `
            <span class="score-vs">VS</span>
            <div class="score-box score-box--cpu">
              <span class="score-label">CPU（${CPU_CONFIGS[s.cpuLevel].name}）</span>
              <span class="score-val">${s.p2Score}</span>
            </div>
          `
              : ''
          }
        </div>

        <div class="hud-btns">
          <button class="btn-icon-sm" data-action="toggle-mute" aria-label="おと">${ctx.muted ? '🔇' : '🔊'}</button>
          <button class="btn-icon-sm" data-action="goto-title" aria-label="もどる">🏠</button>
        </div>
      </header>

      <div class="yomifuda-bar">
        <div class="yomifuda-top">
          <span class="qtype-badge">つぎの<ruby>読<rt>よ</rt></ruby>み<ruby>札<rt>ふだ</rt></ruby>・${qType.badge}</span>
          ${
            s.lastFeedback?.outcome === 'cpu_wrong'
              ? '<span class="cpu-miss-pill">🤖 CPUがおてつき！ チャンス！</span>'
              : ''
          }
        </div>
        <div class="yomifuda-text">「${q.textRuby}」</div>
        ${
          !s.isReviewMode && !s.cpuActed && !s.questionResolved
            ? `<div class="cpu-think-track"><div class="cpu-think-bar" style="width:${cpuRatio}%"></div></div>`
            : ''
        }
      </div>

      <div class="battle-board-wrap">
        <div class="card-grid card-grid--8">
          ${boardCards.map((c) => renderTorifudaCard(c, 'p1', s.p1LockedOut, s, isCelebrating)).join('')}
        </div>
        ${
          isCelebrating
            ? `
          <div class="correct-callout" style="left:${calloutX}%; top:${calloutY}%;" aria-live="polite">
            <div class="callout-pill callout-pill--1p ${winStreak >= 2 ? 'callout-pill--combo' : ''}">
              <div class="callout-main">${winStreak >= 2 ? '🔥 ' : '✨ '}${cheerText}</div>
              <div class="callout-sub">
                <span class="callout-pts">＋1てん</span>
                ${s.lastFeedback?.newlyDiscovered ? '<span class="callout-new">✨ ずかんNEW!</span>' : ''}
              </div>
            </div>
          </div>
        `
            : ''
        }
        ${
          !s.isReviewMode && !s.cpuActed && !s.questionResolved
            ? `<div class="cpu-hand" aria-hidden="true">
                <div class="cpu-hand-inner">
                  <span class="cpu-hand-tag">CPU</span>
                  <svg class="cpu-hand-svg" viewBox="0 0 64 64" width="52" height="52" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="20" y="3" width="24" height="11" rx="5" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/>
                    <circle cx="28" cy="8.5" r="2" fill="#FEF08A"/>
                    <circle cx="36" cy="8.5" r="2" fill="#FEF08A"/>
                    <path d="M22 14H42C48.5 14 53 19.2 53 26V36C53 38.2 51.2 40 49 40C46.8 40 45 38.2 45 36V32H43V43C43 45.2 41.2 47 39 47C36.8 47 35 45.2 35 43V33H33V54C33 56.8 30.8 59 28 59C25.2 59 23 56.8 23 54V32H21L18.4 37.8C17.4 39.8 15 40.7 13 39.7C11 38.7 10.1 36.3 11.1 34.3L16 23.5C17.6 18 19.6 14 22 14Z" fill="#FFF7ED" stroke="#EA580C" stroke-width="3" stroke-linejoin="round"/>
                  </svg>
                </div>
              </div>`
            : ''
        }
      </div>

      ${feedbackOverlay}
    </div>
  `;
}

function renderRoundResultScreen(ctx: UiContext): string {
  const s = ctx.battle;
  if (!s) return '';
  const p2Name = s.mode === '2p' ? '2P' : `CPU（${CPU_CONFIGS[s.cpuLevel].name}）`;

  return `
    <div class="screen screen-result">
      ${renderTopNav(`ROUND ${s.round} / ${s.maxRounds} の<ruby>結果<rt>けっか</rt></ruby>`, ctx.muted)}
      <div class="result-body">
        <div class="result-scoreboard">
          <div class="result-score-card result-score-card--p1">
            <div class="rs-label">${s.mode === '2p' ? '1P' : 'あなた'}</div>
            <div class="rs-round">このラウンド：<strong>+${s.p1RoundScore}</strong></div>
            <div class="rs-total">${s.p1Score}<span>てん</span></div>
          </div>
          <div class="result-vs">VS</div>
          <div class="result-score-card result-score-card--p2">
            <div class="rs-label">${p2Name}</div>
            <div class="rs-round">このラウンド：<strong>+${s.p2RoundScore}</strong></div>
            <div class="rs-total">${s.p2Score}<span>てん</span></div>
          </div>
        </div>

        <div class="result-card-recap">
          <h4>このラウンドで出たカード</h4>
          <div class="recap-chips">
            ${s.roundHistory
              .map((h) => {
                const c = getCardById(h.cardId);
                if (!c) return '';
                const mark = h.winner === 'p1' ? '⭕' : h.winner === 'p2' ? '🤖' : '📘';
                return `<span class="recap-chip">${mark} ${c.name} ${h.newlyDiscovered ? '✨' : ''}</span>`;
              })
              .join('')}
          </div>
        </div>

        <button class="btn-primary btn-lg" data-action="next-round">
          つぎのラウンドへ（ROUND ${s.round + 1} / ${s.maxRounds}）▶
        </button>
      </div>
    </div>
  `;
}

function renderFinalResultScreen(ctx: UiContext): string {
  const s = ctx.battle;
  if (!s) return '';
  const p2Name = s.mode === '2p' ? '2P' : `CPU（${CPU_CONFIGS[s.cpuLevel].name}）`;

  let headline = 'おさらい かんりょう！';
  let sub = `${s.questionsPerRound}もん中 ${s.p1Score}もん せいかいしたよ！`;
  if (!s.isReviewMode) {
    if (s.p1Score > s.p2Score) {
      headline = s.mode === '2p' ? '🏆 1P の しょうり！' : '🏆 あなたの しょうり！';
    } else if (s.p2Score > s.p1Score) {
      headline = s.mode === '2p' ? '🏆 2P の しょうり！' : '🤖 CPU の しょうり！';
    } else {
      headline = '🤝 ひきわけ！ いいしょうぶ！';
    }
    const totalQuestions = s.maxRounds * s.questionsPerRound;
    sub =
      s.maxRounds === 1
        ? `1<ruby>回戦<rt>かいせん</rt></ruby>（${totalQuestions}もん）の<ruby>得点<rt>とくてん</rt></ruby>`
        : `<ruby>全<rt>ぜん</rt></ruby>${s.maxRounds}<ruby>回戦<rt>かいせん</rt></ruby>（${totalQuestions}もん）の<ruby>合計得点<rt>ごうけいとくてん</rt></ruby>`;
  }

  return `
    <div class="screen screen-result">
      ${renderTopNav('<ruby>総合結果<rt>そうごうけっか</rt></ruby>', ctx.muted)}
      <div class="result-body">
        <div class="final-banner">
          <h2>${headline}</h2>
          <p>${sub}</p>
        </div>

        <div class="result-scoreboard">
          <div class="result-score-card result-score-card--p1">
            <div class="rs-label">${s.mode === '2p' ? '1P' : 'あなた'}</div>
            <div class="rs-total">${s.p1Score}<span>てん</span></div>
          </div>
          ${
            !s.isReviewMode
              ? `
            <div class="result-vs">VS</div>
            <div class="result-score-card result-score-card--p2">
              <div class="rs-label">${p2Name}</div>
              <div class="rs-total">${s.p2Score}<span>てん</span></div>
            </div>
          `
              : ''
          }
        </div>

        <div class="result-discovery-box">
          📖 <ruby>図鑑<rt>ずかん</rt></ruby>とうろく：<strong class="accent-text">${ctx.storage.getDiscoveredCount()} / ${ALL_CARDS.length}</strong><ruby>枚<rt>まい</rt></ruby>
          ${s.allDiscoveredThisMatch.length > 0 ? `（今回あたらしく <strong>+${s.allDiscoveredThisMatch.length}枚</strong> とうろく！）` : ''}
        </div>

        <div class="result-actions">
          <button class="btn-primary" data-action="rematch">🎴 もういちど対戦</button>
          <button class="btn-secondary" data-action="goto-encyclopedia">📖 理科図鑑を見る</button>
          <button class="btn-secondary" data-action="goto-review">🔁 おさらいをする</button>
          <button class="btn-ghost" data-action="goto-title">🏠 トップへ</button>
        </div>
      </div>
    </div>
  `;
}

function renderEncyclopediaScreen(ctx: UiContext): string {
  const baseCards = filterCards(ctx.encyclopediaFilters, ALL_CARDS);
  const filtered = baseCards.filter((c) => {
    const p = ctx.storage.getCardProgress(c.id);
    if (ctx.encyclopediaFilters.status === 'discovered') return p.discovered;
    if (ctx.encyclopediaFilters.status === 'undiscovered') return !p.discovered;
    if (ctx.encyclopediaFilters.status === 'favorite') return p.favorite;
    return true;
  });

  const discoveredTotal = ctx.storage.getDiscoveredCount();
  const masteredTotal = ALL_CARDS.filter((c) => ctx.storage.getMastery(c.id) === 'mastered').length;
  const selectedCard = ctx.selectedCardId ? getCardById(ctx.selectedCardId) : null;

  return `
    <div class="screen screen-zukan">
      ${renderTopNav(
        '<ruby>理科図鑑<rt>りかずかん</rt></ruby>',
        ctx.muted,
        `<span class="stat-pill">発見 ${discoveredTotal}/${ALL_CARDS.length} ・ 👑習得 ${masteredTotal}</span>`,
      )}

      <div class="zukan-body">
        <div class="panel zukan-filters">
          ${renderFilterChips(ctx.encyclopediaFilters, 'zukan', false)}
          <div class="filter-row" style="margin-top:6px;">
            <span class="filter-label"><ruby>状態<rt>じょうたい</rt></ruby></span>
            <div class="chip-list">
              ${(
                [
                  ['all', 'すべて'],
                  ['discovered', '登録ずみ'],
                  ['undiscovered', '未登録'],
                  ['favorite', '★ お気に入り'],
                ] as const
              )
                .map(
                  ([val, label]) => `
                <button class="chip ${ctx.encyclopediaFilters.status === val ? 'is-active' : ''}" data-action="zukan-status" data-status="${val}">
                  ${label}
                </button>
              `,
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="zukan-grid">
          ${filtered
            .map((card) => {
              const p = ctx.storage.getCardProgress(card.id);
              const mastery = ctx.storage.getMastery(card.id);
              const mInfo = MASTERY_LABELS[mastery];
              const d = DOMAINS[card.domains[0]];
              return `
                <button class="zukan-card ${p.discovered ? '' : 'is-locked'}" style="--domain-color:${d.color};" data-action="open-card" data-card-id="${card.id}">
                  <div class="zukan-card-top">
                    <span class="zukan-domain">${d.icon} ${d.code}</span>
                    <span class="mastery-badge" style="color:${mInfo.color}; background:${mInfo.bg};">${mInfo.icon} ${mInfo.name}</span>
                  </div>
                  <div class="zukan-art">${renderCardImage(card.id, card.name, !p.discovered)}</div>
                  <div class="zukan-name">${p.discovered ? card.nameRuby : '？？？'}</div>
                  <div class="zukan-foot">
                    <span>${formatGrades(card.grades)}</span>
                    ${p.favorite ? '<span class="fav-star">★</span>' : ''}
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      ${selectedCard ? renderCardDetailModal(selectedCard, ctx.storage) : ''}
    </div>
  `;
}

function renderCardDetailModal(card: CardData, storage: StorageManager): string {
  const p = storage.getCardProgress(card.id);
  const mastery = storage.getMastery(card.id);
  const mInfo = MASTERY_LABELS[mastery];
  const d = DOMAINS[card.domains[0]];
  const related = card.relatedIds.map((id) => getCardById(id)).filter((c): c is CardData => Boolean(c));

  return `
    <div class="modal-backdrop" data-action="close-modal-backdrop">
      <div class="modal-card modal-card--detail">
        <div class="detail-header" style="border-bottom: 3px solid ${d.color};">
          <div class="detail-title-group">
            <span class="domain-pill" style="background:${d.color};">${d.icon} ${d.code}:${d.name}</span>
            <span class="grade-pill">${formatGrades(card.grades)}</span>
            <span class="mastery-badge" style="color:${mInfo.color}; background:${mInfo.bg};">${mInfo.icon} ${mInfo.name}</span>
          </div>
          <div class="detail-header-actions">
            <button class="btn-fav ${p.favorite ? 'is-fav' : ''}" data-action="toggle-fav" data-card-id="${card.id}">
              ${p.favorite ? '★ お気に入り' : '☆ お気に入り'}
            </button>
            <button class="btn-icon-sm" data-action="close-card">✕</button>
          </div>
        </div>

        ${
          !p.discovered
            ? `
          <div class="detail-locked">
            <div class="detail-art-lg">${renderCardImage(card.id, card.name, true)}</div>
            <h3>？？？</h3>
            <p>まだ<ruby>発見<rt>はっけん</rt></ruby>していないカードだよ！ かるた<ruby>対戦<rt>たいせん</rt></ruby>で正解すると<ruby>図鑑<rt>ずかん</rt></ruby>にとうろくされるよ。</p>
            <p class="detail-hint">ヒント：${formatGrades(card.grades)} ・ ${d.name}（${card.units.join(' / ')}）</p>
          </div>
        `
            : `
          <div class="detail-grid">
            <div class="detail-left">
              <div class="detail-art-lg">${renderCardImage(card.id, card.name, false)}</div>
              <div class="detail-stats">
                <span>せいかい：<strong>${p.correctCount}</strong>回</span>
                <span>まちがい：<strong>${p.wrongCount}</strong>回</span>
                <span>習得タイプ：<strong>${p.masteredQuestionTypes.length}/2</strong></span>
              </div>
            </div>
            <div class="detail-right">
              <h3 class="detail-name">${card.nameRuby}</h3>
              <div class="detail-reading">${card.reading} ・ ${card.categories.map((id) => `${CATEGORIES[id].icon}${CATEGORIES[id].name}`).join(' / ')}</div>
              <div class="detail-section">
                <h4>📖 解説</h4>
                <p>${card.explanationRuby}</p>
              </div>
              <div class="detail-section">
                <h4>⚙️ はたらき・ようと</h4>
                <p>${card.function}</p>
              </div>
              <div class="detail-section">
                <h4>🔍 つかいかた・とくちょう</h4>
                <p>${card.howTo}</p>
              </div>
              <div class="detail-section detail-section--safety">
                <h4>⚠️ 安全上の注意</h4>
                <p>${card.safety}</p>
              </div>
              ${
                related.length > 0
                  ? `
                <div class="detail-section">
                  <h4>🔗 関連カード</h4>
                  <div class="related-chips">
                    ${related
                      .map((r) => {
                        const rp = storage.getCardProgress(r.id);
                        return `<button class="chip" data-action="open-card" data-card-id="${r.id}">${rp.discovered ? r.name : '？？？'}</button>`;
                      })
                      .join('')}
                  </div>
                </div>
              `
                  : ''
              }
            </div>
          </div>
        `
        }
      </div>
    </div>
  `;
}

function renderReviewScreen(ctx: UiContext): string {
  const weakList = getWeakCards(ctx.storage, ctx.reviewFilters);

  return `
    <div class="screen screen-review">
      ${renderTopNav('おさらい（<ruby>苦手<rt>にがて</rt></ruby>こくふく）', ctx.muted)}
      <div class="review-body">
        <div class="panel">
          ${renderFilterChips(ctx.reviewFilters, 'review', false)}
        </div>

        <div class="review-summary-bar">
          <div>まちがえたカード：<strong>${weakList.length}</strong><ruby>枚<rt>まい</rt></ruby>（ちがう問題タイプで復習しよう！）</div>
          <button class="btn-primary" data-action="start-review-battle" ${weakList.length === 0 ? 'disabled' : ''}>
            🔁 おさらいスタート（最大8もん）
          </button>
        </div>

        ${
          weakList.length === 0
            ? `
          <div class="empty-state">
            <div class="empty-icon">🌟</div>
            <h3>いまのところ 苦手カードはありません！</h3>
            <p>かるた対戦でまちがえた問題があると、ここに自動で記録されて、べつの読み札でおさらいできるよ。</p>
            <button class="btn-primary" data-action="goto-setup">🎴 かるた対戦へ行く</button>
          </div>
        `
            : `
          <div class="weak-list">
            ${weakList
              .map((entry) => {
                const d = DOMAINS[entry.card.domains[0]];
                const mastery = ctx.storage.getMastery(entry.card.id);
                const mInfo = MASTERY_LABELS[mastery];
                return `
                  <div class="weak-row" style="border-left: 5px solid ${d.color};">
                    <div class="weak-art">${renderCardImage(entry.card.id, entry.card.name)}</div>
                    <div class="weak-info">
                      <div class="weak-name">${entry.card.nameRuby} <span class="weak-grade">${formatGrades(entry.card.grades)}</span></div>
                      <div class="weak-meta">
                        <span class="mastery-badge" style="color:${mInfo.color}; background:${mInfo.bg};">${mInfo.icon} ${mInfo.name}</span>
                        <span>まちがい <strong>${entry.wrongCount}</strong>回</span>
                        <span>せいかい <strong>${entry.correctCount}</strong>回</span>
                        <span>最終日：${entry.lastAttemptDate ?? '-'}</span>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        }
      </div>
    </div>
  `;
}

function renderPrintScreen(ctx: UiContext): string {
  const cards = filterCards(ctx.printFilters, ALL_CARDS);
  const printModes: Array<[PrintMode, string]> = [
    ['both', '取り札＋読み札（別ページ）'],
    ['torifuda', '取り札のみ'],
    ['yomifuda', '読み札のみ'],
    ['list', 'カード一覧'],
    ['answers', '解答一覧'],
    ['encyclopedia', '理科図鑑シート'],
  ];

  return `
    <div class="screen screen-print">
      <div class="no-print">
        ${renderTopNav('A4<ruby>印刷<rt>いんさつ</rt></ruby>プレビュー', ctx.muted, `<button class="btn-primary" data-action="do-print">🖨️ A4で印刷する</button>`)}
        <div class="print-controls panel">
          <div class="filter-row">
            <span class="filter-label"><ruby>種類<rt>しゅるい</rt></ruby></span>
            <div class="chip-list">
              ${printModes
                .map(
                  ([mode, label]) => `
                <button class="chip ${ctx.printMode === mode ? 'is-active' : ''}" data-action="set-print-mode" data-print-mode="${mode}">${label}</button>
              `,
                )
                .join('')}
            </div>
          </div>
          ${renderFilterChips(ctx.printFilters, 'print', false)}
          <div class="print-count-note">印刷たいしょう：<strong>${cards.length}</strong>枚のカード（A4たて・切り取り線つき・白背景）</div>
        </div>
      </div>

      <div class="print-preview-stage">
        ${generatePrintHtml(ctx.printMode, cards)}
      </div>
    </div>
  `;
}

export function renderApp(ctx: UiContext): string {
  switch (ctx.screen) {
    case 'title':
      return renderTitleScreen(ctx);
    case 'setup':
      return renderSetupScreen(ctx);
    case 'battle':
    case 'reviewBattle':
      return renderBattleScreen(ctx);
    case 'roundResult':
      return renderRoundResultScreen(ctx);
    case 'finalResult':
      return renderFinalResultScreen(ctx);
    case 'encyclopedia':
      return renderEncyclopediaScreen(ctx);
    case 'review':
      return renderReviewScreen(ctx);
    case 'print':
      return renderPrintScreen(ctx);
  }
}
