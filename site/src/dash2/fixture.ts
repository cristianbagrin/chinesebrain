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

/**
 * A list the size and shape of Chris's (Dec 2026): 2,496 words, 1,797 known, stamped over 14 months, a run of
 * 10 days up to today and a best of 12. Made-up words, real proportions.
 */
function chrisSize(r: () => number, now: number): Data {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const at = (ago: number, hours: number) => Math.min(now - 60_000, midnight - ago * DAY + hours * 3600_000);
  // Which days have stamps: today back 9 days (a run of 10), a gap, a run of 12 in the spring, else most days.
  const active = (ago: number) => ago <= 9 || (ago >= 200 && ago < 212) || (ago !== 10 && ago !== 199 && ago !== 212 && ago % 11 !== 5 && r() < 0.62);
  const days: number[] = [];
  for (let ago = 0; ago < 430; ago++) if (active(ago)) days.push(ago);
  const chars = [...new Set(SEED.map((x) => x[0]).join('') + '的一是不了在人有我他這中大來上個們到說時要就出會也你對生能而子那得於著下自之年過發後作裡用道行所然家種事成方多經麼去法學如都同現當沒動面起看定天分還進好小部其些主樣理心她本前開但因只從想實日軍者意無力它與長把機十民第公此已工使情明性知全三又關點正業外將兩高間由問很最重並物手應戰向頭文體政美相見被利什二等產或新己制身果加西斯月話合回特代內信表化老給世位次度門任常先海通教兒原東聲提立及比員解水名真論處走義各入幾口認條平系氣題活爾更別打女變四神總何電數安少報才結反受目太量再感建務做接必場件計管期市直德資命山金指克許統區保至隊形社便空決治展馬科司五基眼書非則聽白卻界達光放強即像難且權思王象完設式色路記南品住告類求據程北邊死張該交規萬取拉格望覺術領共確傳師觀清今切院讓識候帶導爭運笑飛風步改收根干造言聯持組每濟車親極林服快辦議往元英士證近失轉夫令準布始怎呢存未遠叫台單影具羅字愛擊流備兵連調深商算質團集百需價花黨華城石級整府離況亞請技際約示復病息究線似官火斷精滿支視消越器容照須九增研寫稱企八功嗎包片史委乎查輕易早曾除農找裝廣顯吧阿李標談吃圖念六引歷首醫局突專費號盡另周較注語僅考落青隨選列武紅響雖推勢參希古眾構房半節土投某案黑維革劃敵致陳律足態護七興派孩驗責營星夠章音跟志底站嚴巴例防族供效續施留講型料終答緊黃絕奇察母京段依批群項故按河米圍江織害斗雙境客紀採舉殺攻父蘇密低朝友訴止細願千值仍男錢破網熱助倒育屬坐帝限船臉職速刻樂否剛威毛狀率甚獨球般普怕彈校苦創假久錯承印晚蘭試股拿腦預誰益陽若哪微尼繼送急血驚傷素藥適波夜省初喜衛源食險待述陸習置居勞財環排福納歡雷警獲模充負雲停木游龍樹疑層冷洲衝射略範竟句室異激漢村哈策演簡卡罪判擔州靜退既衣您宗積餘痛檢差富靈協角佔配征修皮揮勝降階審沉堅善媽劉讀啊超免壓銀買皇養伊懷執副亂抗犯追幫宣佛歲航優怪香著田鐵控稅左右份穿藝背陣草腳概惡塊頓敢守酒島托央戶烈洋哥索胡款靠評版寶座釋景顧弟登貨互付伯慢歐換聞危忙核暗姐介壞討麗良序升監臨亮露永呼味野架域沙掉括艦魚雜誤湯')];
  const words: WordRecord[] = [];
  const seen = new Set<string>();
  const statuses: Status[] = ['fresh', 'learning', 'known'];
  // 1,797 known, 402 learning, 297 fresh: newer words lean fresh, older ones known.
  let left = { known: 1797, learning: 402, fresh: 297 };
  while (words.length < 2496) {
    const n = 1 + Math.floor(r() * r() * 3.2) + (r() < 0.08 ? 1 : 0);
    const w = Array.from({ length: n }, () => chars[Math.floor(r() * chars.length)]).join('');
    if (seen.has(w)) continue;
    seen.add(w);
    const base = SEED[Math.floor(r() * SEED.length)];
    // Most stamps are recent; a long tail back to last October.
    const ago = days[Math.min(days.length - 1, Math.floor(r() ** 1.6 * days.length))];
    const t = at(ago, 8 + r() * 14);
    const lean = ago < 30 ? [0.45, 0.35, 0.2] : ago < 120 ? [0.1, 0.25, 0.65] : [0.02, 0.08, 0.9];
    let s: Status = statuses[r() < lean[0] ? 0 : r() < lean[1] / (1 - lean[0]) ? 1 : 2];
    if (!left[s]) s = (Object.keys(left) as Status[]).find((k) => left[k])!;
    left = { ...left, [s]: left[s] - 1 };
    const long = r() < 0.06;
    const g = long ? `${base[2]}; also used for ${SEED[Math.floor(r() * SEED.length)][2]} in everyday talk, and in a few set phrases you meet in the news` : base[2];
    words.push({ w, s, p: r() < 0.97 ? base[1] : undefined, g: r() < 0.98 ? g : undefined, added: t - Math.floor(r() * 30) * DAY, updated: t, hist: [{ t, s }], looks: Math.floor(r() * r() * 30), ctx: [] });
  }
  // Every active day has at least one stamp (the run and the best depend on it).
  const stamped = new Set(words.map((w) => Math.round((midnight - new Date(w.updated).setHours(0, 0, 0, 0)) / DAY)));
  let i = 0;
  for (const ago of days)
    if (!stamped.has(ago)) {
      const w = words[i++];
      const t = at(ago, 0.5);
      w.hist = [{ t, s: w.s }, ...w.hist];
    }
  return { words, logs: [], saved: {} };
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
  if (name === 'chris') return chrisSize(r, now);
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
