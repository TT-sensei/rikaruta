function buildRange(prefix: string, max: number): string[] {
  const ids: string[] = [];
  for (let i = 1; i <= max; i++) {
    ids.push(`${prefix}${String(i).padStart(2, '0')}`);
  }
  return ids;
}

const CARD_IMAGE_IDS = new Set<string>([
  ...buildRange('sci_a', 45),
  ...buildRange('sci_b', 50),
  ...buildRange('sci_c', 73),
  ...buildRange('sci_d', 68),
]);

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function hasCardArt(cardId: string): boolean {
  return CARD_IMAGE_IDS.has(cardId);
}

export function getCardImagePath(cardId: string): string {
  return `assets/cards/${cardId}.png`;
}

export function renderCardImage(cardId: string, alt = '', silhouette = false): string {
  const src = getCardImagePath(cardId);
  const cls = silhouette ? 'card-img card-img--silhouette' : 'card-img';
  const safeAlt = silhouette ? '' : escapeAttr(alt);
  return `<img class="${cls}" src="${src}" alt="${safeAlt}" decoding="async" draggable="false" />`;
}
