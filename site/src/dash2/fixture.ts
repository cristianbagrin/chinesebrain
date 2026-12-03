// Made-up word lists for trying the Dashboard without anyone's data (staging and local only):
// ?fixture=none | one | typical | worst | big. The same list every time (a seeded random).
import type { Context, SavedSentence, Status, WordRecord } from '../../../src/shared/types.ts';
import type { Data } from './sources.ts';

const SEED: [string, string, string][] = [
  ['夜市', 'yèshì', 'night market'],
  ['捷運', 'jiéyùn', 'MRT; metro'],
  ['方便', 'fāngbiàn', 'convenient'],
  ['晚餐', 'wǎncān', 'dinner'],
  ['車站', 'chēzhàn', 'station'],
  ['走路', 'zǒulù', 'to walk'],
  ['颱風', 'táifēng', 'typhoon'],
  ['便當', 'biàndāng', 'lunch box'],
  ['機車', 'jīchē', 'scooter; (slang) annoying'],
  ['珍珠奶茶', 'zhēnzhū nǎichá', 'bubble tea'],
  ['臺北', 'táiběi', 'Taipei'],
  ['經驗', 'jīngyàn', 'experience'],
  ['老闆', 'lǎobǎn', 'boss; shop owner'],
  ['好吃', 'hǎochī', 'tasty'],
  ['加油', 'jiāyóu', 'come on! you can do it'],
  ['麻煩', 'máfán', 'trouble; to bother'],
  ['餐廳', 'cāntīng', 'restaurant'],
  ['手機', 'shǒujī', 'cell phone'],
  ['影片', 'yǐngpiàn', 'video'],
  ['字幕', 'zìmù', 'subtitles'],
  ['發音', 'fāyīn', 'pronunciation'],
  ['練習', 'liànxí', 'to practice'],
  ['其實', 'qíshí', 'actually'],
  ['所以', 'suǒyǐ', 'so; therefore'],
  ['那', 'nà', 'that'],
  ['吃', 'chī', 'to eat'],
  ['懶', 'lǎn', 'lazy'],
  ['熱鬧', 'rènào', 'lively; bustling'],
  ['附近', 'fùjìn', 'nearby'],
  ['排隊', 'páiduì', 'to line up'],
  ['推薦', 'tuījiàn', 'to recommend'],
  ['紀錄片', 'jìlùpiàn', 'documentary'],
  ['一石二鳥', 'yìshí èrniǎo', 'kill two birds with one stone'],
  ['馬馬虎虎', 'mǎmǎ hūhū', 'so-so; careless'],
  ['手搖飲', 'shǒuyáoyǐn', 'hand-shaken drinks'],
  ['悠遊卡', 'yōuyóukǎ', 'EasyCard (transit card)'],
  ['便利商店', 'biànlì shāngdiàn', 'convenience store'],
  ['騎', 'qí', 'to ride'],
  ['聊天', 'liáotiān', 'to chat'],
  ['習慣', 'xíguàn', 'habit; to be used to'],
];

const SENTENCES = [
  '我們今天晚上去夜市吃東西，好不好？',
  '搭捷運到車站只要十分鐘，很方便。',
  '颱風來了，所以學校今天放假。',
  '這家便當店的老闆人很好，每次都多給我一點菜。',
  '其實我覺得自己的發音還需要多練習。',
];

/** A small seeded random, so the made-up list is the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const DAY = 86_400_000;

function word(r: () => number, w: string, p: string | undefined, g: string | undefined, now: number, spread = 120): WordRecord {
  const statuses: Status[] = ['fresh', 'learning', 'known'];
  const added = now - Math.floor(r() * spread * DAY) - Math.floor(r() * DAY);
  const hist: { t: number; s: Status }[] = [{ t: added, s: statuses[Math.floor(r() * 3)] }];
  if (r() < 0.4) hist.push({ t: Math.min(now - 60_000, added + Math.floor(r() * 20 * DAY)), s: statuses[Math.floor(r() * 3)] });
  const last = hist[hist.length - 1];
  const sentence = SENTENCES.find((s) => s.includes(w));
  const ctx: Context[] = sentence
    ? [{ text: sentence, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'Taipei street food tour', t: Math.floor(r() * 900), at: added, src: 'yt' }]
    : r() < 0.3
      ? [{ text: `我昨天在新聞上看到「${w}」這個詞。`, url: 'https://www.cna.com.tw/news/aipl/202612030001.aspx', at: added, src: 'web' }]
      : [];
  return { w, s: last.s, p, g, added, updated: last.t, hist, looks: Math.floor(r() * r() * 30), ctx };
}

export function fixture(name: string, now = Date.now()): Data | null {
  const r = rng(7);
  const saved: Record<string, SavedSentence[]> = {};
  if (name === 'none') return { words: [], logs: [], saved };
  if (name === 'one') {
    const w = word(r, '夜市', 'yèshì', 'night market', now, 1);
    return { words: [{ ...w, s: 'fresh', updated: now - 3600_000, hist: [{ t: now - 3600_000, s: 'fresh' }] }], logs: [], saved };
  }
  if (name === 'typical') return { words: SEED.map(([w, p, g]) => word(r, w, p, g, now)), logs: [], saved };
  if (name === 'worst') {
    const words = SEED.slice(0, 14).map(([w, p, g]) => word(r, w, p, g, now, 3));
    words.push(
      word(r, '中華民國國家發展委員會', 'zhōnghuá mínguó guójiā fāzhǎn wěiyuánhuì', 'National Development Council of the Republic of China (Taiwan), the cabinet-level agency for planning, which some people also call by its old English name', now, 2),
      word(r, '亂七八糟', 'luànqībāzāo', 'in a mess; in complete disorder; topsy-turvy; at sixes and sevens; chaotic; all over the place; higgledy-piggledy; helter-skelter', now, 2),
      word(r, '𠂇', undefined, undefined, now, 2),
      word(r, '那個', 'nèige', undefined, now, 2),
      word(r, '麥當勞', undefined, 'McDonald’s', now, 2),
      word(r, '鬱', 'yù', 'melancholy; luxuriant; dense; (surname)', now, 2),
      word(r, '超級無敵霹靂好吃的滷肉飯', 'chāojí wúdí pīlì hǎochī de lǔròufàn', 'super amazingly delicious braised pork rice 🍚🔥', now, 2),
      word(r, '人', 'rén', 'Supercalifragilisticexpialidocious-person-word-without-any-spaces-at-all-to-break', now, 2),
    );
    words[0].ctx = [
      { text: `${'這是一個非常非常長的句子，'.repeat(6)}我們去夜市吧。`, url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', title: 'A very long video title that goes on and on and on about Taiwanese night markets in every city', t: 4000, at: now, src: 'yt' },
      ...words[0].ctx,
    ];
    saved['夜市'] = [{ zh: '夜市很熱鬧。', en: 'The night market is lively.', at: now - DAY }];
    return { words, logs: [], saved };
  }
  if (name === 'big') {
    const words: WordRecord[] = [];
    const chars = [...new Set(SEED.map((x) => x[0]).join(''))];
    const seen = new Set<string>();
    for (let i = 0; words.length < 5000 && i < 60000; i++) {
      const n = 1 + Math.floor(r() * r() * 4);
      const w = Array.from({ length: n }, () => chars[Math.floor(r() * chars.length)]).join('');
      if (seen.has(w)) continue;
      seen.add(w);
      const base = SEED[Math.floor(r() * SEED.length)];
      words.push(word(r, w, r() < 0.9 ? base[1] : undefined, r() < 0.93 ? `${base[2]} (${words.length + 1})` : undefined, now, 720));
    }
    return { words, logs: [], saved };
  }
  return null;
}
