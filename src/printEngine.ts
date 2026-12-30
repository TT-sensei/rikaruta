import { renderCardImage } from './data/cardArt';
import { CATEGORIES, DOMAINS, formatGrades, QUESTION_TYPE_LABELS } from './data/curriculum';
import type { CardData } from './types';

export type PrintMode = 'torifuda' | 'yomifuda' | 'both' | 'list' | 'answers' | 'encyclopedia';

function chunk<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

function renderTorifudaPages(cards: CardData[]): string {
  // 8 cards per A4 portrait page (2 columns x 4 rows) with dashed cut lines
  const pages = chunk(cards, 8);
  return pages
    .map(
      (pageCards, idx) => `
      <section class="print-page">
        <div class="print-page-header">
          <span>リかるた【<ruby>取<rt>と</rt></ruby>り<ruby>札<rt>ふだ</rt></ruby>】</span>
          <span>ページ ${idx + 1} / ${pages.length}</span>
        </div>
        <div class="print-card-grid">
          ${pageCards
            .map((card) => {
              const d = DOMAINS[card.domains[0]];
              const cat = CATEGORIES[card.categories[0]];
              return `
                <article class="print-torifuda" style="--domain-color:${d.color};">
                  <div class="print-torifuda-top">
                    <span class="print-domain-tag">${d.icon} ${d.code}:${d.shortName}</span>
                    <span class="print-grade-tag">${formatGrades(card.grades)}</span>
                  </div>
                  <div class="print-torifuda-art">${renderCardImage(card.id, card.name)}</div>
                  <div class="print-torifuda-name">${card.nameRuby}</div>
                  <div class="print-torifuda-cat">${cat.icon} ${cat.name}</div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    `,
    )
    .join('');
}

function renderYomifudaPages(cards: CardData[]): string {
  // Reading cards contain ONLY the question text (no answer name on the front) on separate A4 pages
  const yomiItems = cards.map((card) => ({
    cardId: card.id,
    q: card.questions[0],
    grades: card.grades,
    domain: card.domains[0],
  }));
  const pages = chunk(yomiItems, 8);
  return pages
    .map(
      (pageItems, idx) => `
      <section class="print-page">
        <div class="print-page-header">
          <span>リかるた【<ruby>読<rt>よ</rt></ruby>み<ruby>札<rt>ふだ</rt></ruby>】</span>
          <span>ページ ${idx + 1} / ${pages.length}</span>
        </div>
        <div class="print-card-grid">
          ${pageItems
            .map((item) => {
              const d = DOMAINS[item.domain];
              const qType = QUESTION_TYPE_LABELS[item.q.type];
              return `
                <article class="print-yomifuda">
                  <div class="print-yomifuda-top">
                    <span>${d.icon} ${d.code}</span>
                    <span>${qType.badge} / ${formatGrades(item.grades)}</span>
                  </div>
                  <div class="print-yomifuda-text">${item.q.textRuby}</div>
                  <div class="print-yomifuda-id">ID: ${item.q.id}</div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    `,
    )
    .join('');
}

function renderListPages(cards: CardData[]): string {
  const pages = chunk(cards, 18);
  return pages
    .map(
      (pageCards, idx) => `
      <section class="print-page">
        <div class="print-page-header">
          <span>リかるた【カード<ruby>一覧<rt>いちらん</rt></ruby>】</span>
          <span>ページ ${idx + 1} / ${pages.length}</span>
        </div>
        <table class="print-table">
          <thead>
            <tr>
              <th>なまえ</th>
              <th>よみ</th>
              <th>学年</th>
              <th>領域</th>
              <th>ひとこと解説</th>
            </tr>
          </thead>
          <tbody>
            ${pageCards
              .map((c) => {
                const d = DOMAINS[c.domains[0]];
                return `
                  <tr>
                    <td><strong>${c.nameRuby}</strong></td>
                    <td>${c.reading}</td>
                    <td>${formatGrades(c.grades)}</td>
                    <td>${d.icon} ${d.name}</td>
                    <td>${c.explanation}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </section>
    `,
    )
    .join('');
}

function renderAnswerPages(cards: CardData[]): string {
  const pages = chunk(cards, 14);
  return pages
    .map(
      (pageCards, idx) => `
      <section class="print-page">
        <div class="print-page-header">
          <span>リかるた【<ruby>解答一覧<rt>かいとういちらん</rt></ruby>】</span>
          <span>ページ ${idx + 1} / ${pages.length}</span>
        </div>
        <table class="print-table">
          <thead>
            <tr>
              <th>問題ID</th>
              <th>読み札の問題文</th>
              <th>正解カード</th>
            </tr>
          </thead>
          <tbody>
            ${pageCards
              .map(
                (c) => `
                <tr>
                  <td>${c.questions[0].id}</td>
                  <td>${c.questions[0].text}</td>
                  <td><strong>${c.nameRuby}</strong></td>
                </tr>
              `,
              )
              .join('')}
          </tbody>
        </table>
      </section>
    `,
    )
    .join('');
}

function renderEncyclopediaPages(cards: CardData[]): string {
  const pages = chunk(cards, 4);
  return pages
    .map(
      (pageCards, idx) => `
      <section class="print-page">
        <div class="print-page-header">
          <span>リかるた【<ruby>理科図鑑<rt>りかずかん</rt></ruby>シート】</span>
          <span>ページ ${idx + 1} / ${pages.length}</span>
        </div>
        <div class="print-zukan-list">
          ${pageCards
            .map((c) => {
              const d = DOMAINS[c.domains[0]];
              return `
                <article class="print-zukan-item">
                  <div class="print-zukan-art">${renderCardImage(c.id, c.name)}</div>
                  <div class="print-zukan-body">
                    <div class="print-zukan-head">
                      <strong>${c.nameRuby}</strong>
                      <span class="print-zukan-meta">${d.icon} ${d.name} ・ ${formatGrades(c.grades)}</span>
                    </div>
                    <p>${c.explanationRuby}</p>
                    <p class="print-zukan-sub"><strong>はたらき：</strong>${c.function}</p>
                    <p class="print-zukan-sub"><strong>安全の注意：</strong>${c.safety}</p>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    `,
    )
    .join('');
}

export function generatePrintHtml(mode: PrintMode, cards: CardData[]): string {
  if (cards.length === 0) {
    return '<div class="print-empty">条件にあうカードがありません。</div>';
  }
  switch (mode) {
    case 'torifuda':
      return renderTorifudaPages(cards);
    case 'yomifuda':
      return renderYomifudaPages(cards);
    case 'both':
      return renderTorifudaPages(cards) + renderYomifudaPages(cards);
    case 'list':
      return renderListPages(cards);
    case 'answers':
      return renderAnswerPages(cards);
    case 'encyclopedia':
      return renderEncyclopediaPages(cards);
  }
}
