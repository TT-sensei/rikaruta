import type { CategoryId, CpuLevel, Difficulty, DomainCode, MasteryState, QuestionType } from '../types';

export interface DomainInfo {
  code: DomainCode;
  name: string;
  nameRuby: string;
  shortName: string;
  icon: string;
  color: string;
  lightBg: string;
  borderColor: string;
  textColor: string;
  description: string;
}

export const DOMAINS: Record<DomainCode, DomainInfo> = {
  A: {
    code: 'A',
    name: 'エネルギー',
    nameRuby: 'エネルギー',
    shortName: 'エネルギー',
    icon: '⚡',
    color: '#E67E22',
    lightBg: '#FFF4E6',
    borderColor: '#F39C12',
    textColor: '#9C4A00',
    description: '電気・磁石・光・音・力',
  },
  B: {
    code: 'B',
    name: '粒子',
    nameRuby: '<ruby>粒子<rt>りゅうし</rt></ruby>',
    shortName: 'りゅうし',
    icon: '🧪',
    color: '#2563EB',
    lightBg: '#EFF6FF',
    borderColor: '#3B82F6',
    textColor: '#1E40AF',
    description: '水・空気・燃焼・溶解・物質',
  },
  C: {
    code: 'C',
    name: '生命',
    nameRuby: '<ruby>生命<rt>せいめい</rt></ruby>',
    shortName: 'せいめい',
    icon: '🌱',
    color: '#16A34A',
    lightBg: '#F0FDF4',
    borderColor: '#22C55E',
    textColor: '#166534',
    description: '植物・動物・人体・生態',
  },
  D: {
    code: 'D',
    name: '地球',
    nameRuby: '<ruby>地球<rt>ちきゅう</rt></ruby>',
    shortName: 'ちきゅう',
    icon: '🌍',
    color: '#7C3AED',
    lightBg: '#F5F3FF',
    borderColor: '#8B5CF6',
    textColor: '#5B21B6',
    description: '天気・地層・天体・地形',
  },
};

export const DOMAIN_LIST: DomainInfo[] = [DOMAINS.A, DOMAINS.B, DOMAINS.C, DOMAINS.D];

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  nameRuby: string;
  icon: string;
}

export const CATEGORIES: Record<CategoryId, CategoryInfo> = {
  tool: { id: 'tool', name: '実験・観察道具', nameRuby: '<ruby>実験<rt>じっけん</rt></ruby>・<ruby>観察道具<rt>かんさつどうぐ</rt></ruby>', icon: '🔬' },
  plant: { id: 'plant', name: '植物', nameRuby: '<ruby>植物<rt>しょくぶつ</rt></ruby>', icon: '🌿' },
  animal: { id: 'animal', name: '動物・昆虫', nameRuby: '<ruby>動物<rt>どうぶつ</rt></ruby>・<ruby>昆虫<rt>こんちゅう</rt></ruby>', icon: '🦋' },
  human: { id: 'human', name: '人体', nameRuby: '<ruby>人体<rt>じんたい</rt></ruby>', icon: '🫀' },
  weather: { id: 'weather', name: '天気・気象', nameRuby: '<ruby>天気<rt>てんき</rt></ruby>・<ruby>気象<rt>きしょう</rt></ruby>', icon: '⛅' },
  earth: { id: 'earth', name: '地球・地形', nameRuby: '<ruby>地球<rt>ちきゅう</rt></ruby>・<ruby>地形<rt>ちけい</rt></ruby>', icon: '⛰️' },
  space: { id: 'space', name: '宇宙・天体', nameRuby: '<ruby>宇宙<rt>うちゅう</rt></ruby>・<ruby>天体<rt>てんたい</rt></ruby>', icon: '🌙' },
  matter: { id: 'matter', name: '物質・性質', nameRuby: '<ruby>物質<rt>ぶっしつ</rt></ruby>・<ruby>性質<rt>せいしつ</rt></ruby>', icon: '💧' },
  energy: { id: 'energy', name: '電気・磁石・力', nameRuby: '<ruby>電気<rt>でんき</rt></ruby>・<ruby>磁石<rt>じしゃく</rt></ruby>・<ruby>力<rt>ちから</rt></ruby>', icon: '🧲' },
  phenomenon: { id: 'phenomenon', name: '光・音・現象', nameRuby: '<ruby>光<rt>ひかり</rt></ruby>・<ruby>音<rt>おと</rt></ruby>・<ruby>現象<rt>げんしょう</rt></ruby>', icon: '🌈' },
};

export const CATEGORY_LIST: CategoryInfo[] = Object.values(CATEGORIES);

export const DIFFICULTY_LABELS: Record<Difficulty, { name: string; ruby: string; color: string }> = {
  basic: { name: '基礎', ruby: '<ruby>基礎<rt>きそ</rt></ruby>', color: '#16A34A' },
  standard: { name: '標準', ruby: '<ruby>標準<rt>ひょうじゅん</rt></ruby>', color: '#2563EB' },
  advanced: { name: '発展', ruby: '<ruby>発展<rt>はってん</rt></ruby>', color: '#9333EA' },
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, { name: string; badge: string }> = {
  NAME: { name: 'なまえ', badge: 'なまえ' },
  FUNCTION: { name: 'はたらき', badge: 'はたらき' },
  USE: { name: 'つかいみち', badge: 'つかいみち' },
  FEATURE: { name: 'とくちょう', badge: 'とくちょう' },
  PHENOMENON: { name: 'げんしょう', badge: 'げんしょう' },
  COMPARE: { name: 'くらべよう', badge: 'くらべよう' },
};

export const CPU_CONFIGS: Record<
  CpuLevel,
  {
    name: string;
    ruby: string;
    stars: string;
    accuracy: number;
    minDelayMs: number;
    maxDelayMs: number;
    description: string;
  }
> = {
  beginner: {
    name: '初級',
    ruby: '<ruby>初級<rt>しょきゅう</rt></ruby>',
    stars: '★☆☆',
    accuracy: 0.55,
    minDelayMs: 4500,
    maxDelayMs: 7500,
    description: 'ゆっくり考えるよ（正答率 約55%）',
  },
  intermediate: {
    name: '中級',
    ruby: '<ruby>中級<rt>ちゅうきゅう</rt></ruby>',
    stars: '★★☆',
    accuracy: 0.75,
    minDelayMs: 3000,
    maxDelayMs: 5500,
    description: 'バランスよく勝負！（正答率 約75%）',
  },
  advanced: {
    name: '上級',
    ruby: '<ruby>上級<rt>じょうきゅう</rt></ruby>',
    stars: '★★★',
    accuracy: 0.9,
    minDelayMs: 2000,
    maxDelayMs: 3800,
    description: 'すばやく正確にねらうよ！（正答率 約90%）',
  },
};

export const MASTERY_LABELS: Record<MasteryState, { name: string; ruby: string; icon: string; color: string; bg: string }> = {
  undiscovered: { name: '未発見', ruby: '<ruby>未発見<rt>みはっけん</rt></ruby>', icon: '？', color: '#64748B', bg: '#F1F5F9' },
  discovered: { name: '発見', ruby: '<ruby>発見<rt>はっけん</rt></ruby>', icon: '★', color: '#D97706', bg: '#FEF3C7' },
  learning: { name: '学習中', ruby: '<ruby>学習中<rt>がくしゅう中</rt></ruby>', icon: '📘', color: '#2563EB', bg: '#DBEAFE' },
  mastered: { name: '習得', ruby: '<ruby>習得<rt>しゅうとく</rt></ruby>', icon: '👑', color: '#15803D', bg: '#DCFCE7' },
};

export function formatGrades(grades: number[]): string {
  if (grades.length === 0) return '';
  if (grades.length === 4) return '全学年';
  return grades.join('・') + '年';
}
