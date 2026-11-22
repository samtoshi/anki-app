// 達成ページ（カードの覚えぐあいをタイルで見る）と、塾テストのページ
// - タイル1まい＝カード1まい。色は覚えぐあいの4段階（記録の state から。記録は読むだけで変えない）
// - 社会：地理は日本地図の地方に、歴史は年表の時代に、テーマ（回・回の中の一部）ごとのタイルをならべる
//   どの回がどこに入るかは、カードの中身と同じところ（manifest.themes）に書いてある
// - 塾テスト：manifest.scores（家族だけが読める）。このファイルには数字も塾の名前も入れない
import { JAPAN } from './japanmap.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** タイルの4段階：0 まだ／1 学習中（復習の間かくが7日未満）／2 もうすこし（7〜20日）／3 覚えた（21日以上＝進み具合の「覚えた」と同じ） */
export const LEVELS = [
  { label: 'まだ', mark: '⚪' },
  { label: '学習中', mark: '🟡' },
  { label: 'もうすこし', mark: '🟢' },
  { label: '覚えた', mark: '🌟' },
];
export function tileLevel(s) {
  if (!s || !s.seen) return 0;
  if ((s.interval || 0) >= 21) return 3;
  if ((s.interval || 0) >= 7) return 2;
  return 1;
}
/** カードの集まりのまとめ。pct＝覚えた割合、prog＝進み（学習中・もうすこしも少しずつ数える） */
export function summarize(cards, states = {}) {
  const c = [0, 0, 0, 0];
  for (const card of cards) c[tileLevel(states[card.id])] += 1;
  const total = cards.length;
  const pct = total ? Math.round((c[3] / total) * 100) : 0;
  const prog = total ? Math.round(((c[1] * 0.3 + c[2] * 0.65 + c[3]) / total) * 100) : 0;
  return { total, c, pct, prog };
}
/** 進みぐあい（0〜100）→ 色（灰色 → 黄 → 緑） */
export function heat(p) {
  if (p <= 0) return '#ece6f0';
  if (p < 25) return '#ffe08a';
  if (p < 50) return '#ffc65c';
  if (p < 75) return '#9ddc8f';
  return '#3fb56b';
}

export const REGIONS = {
  hokkaido: { name: '北海道地方', short: '北海道', bubble: [108, 2] },
  tohoku: { name: '東北地方', short: '東北', bubble: [242, 100] },
  kanto: { name: '関東地方', short: '関東', bubble: [236, 214] },
  chubu: { name: '中部地方', short: '中部', bubble: [104, 136] },
  kinki: { name: '近畿地方', short: '近畿', bubble: [150, 272] },
  chushikoku: { name: '中国・四国地方', short: '中国・四国', bubble: [2, 150] },
  kyushu: { name: '九州地方（沖縄をふくむ）', short: '九州・沖縄', bubble: [62, 290] },
};
export const ERAS = [
  { k: 'jomon', name: '旧石器・縄文時代', y: '1万年以上前〜', e: '🏺', sub: '🦣', c: '#f6d7b0' },
  { k: 'yayoi', name: '弥生時代', y: '紀元前4世紀ごろ〜', e: '🌾', sub: '🏠', c: '#f9e7a6' },
  { k: 'kofun', name: '古墳時代', y: '3世紀後半〜', e: '⛰️', sub: '🐴', c: '#d9ecb5' },
  { k: 'asuka', name: '飛鳥時代', y: '592年〜', e: '🛕', sub: '📜', c: '#c8eedc' },
  { k: 'nara', name: '奈良時代', y: '710年〜', e: '🦌', sub: '🔔', c: '#bfe6f0' },
  { k: 'heian', name: '平安時代', y: '794年〜', e: '👘', sub: '🌸', c: '#ffd9e6' },
  { k: 'kamakura', name: '鎌倉時代', y: '1185年ごろ〜', e: '🏹', sub: '🐎', c: '#e3d9ff' },
  { k: 'muromachi', name: '室町時代', y: '1338年〜', e: '🍵', sub: '⛩️', c: '#d6f0d0' },
  { k: 'azuchi', name: '戦国・安土桃山時代', y: '1467年ごろ〜', e: '⚔️', sub: '🏯', c: '#ffe0c2' },
  { k: 'edo', name: '江戸時代', y: '1603年〜', e: '🏮', sub: '🗻', c: '#ffd3cc' },
  { k: 'meiji', name: '明治時代', y: '1868年〜', e: '🚂', sub: '🎌', c: '#d4e4ff' },
  { k: 'taisho', name: '大正時代', y: '1912年〜', e: '🎩', sub: '☕', c: '#f0dcff' },
  { k: 'showa', name: '昭和時代（戦前・戦中）', y: '1926年〜', e: '📻', sub: '🕊️', c: '#e6e6e6' },
  { k: 'gendai', name: '戦後〜現代', y: '1945年〜', e: '📺', sub: '📱', c: '#cdf2f2' },
];

/**
 * 社会（と入試 歴史）のテーマ一覧を作る
 * decks: アプリのデッキ（units に cards）／ themes: manifest.themes
 * → [{ key, deck, kai, cat:'geo'|'history'|'other', region?, era?, label, cards }]
 *   themes に書いていないカードは、回ごとに「その他」にまとめる
 */
export function buildThemes(decks, themes = [], deckIds = ['shakai', 'nyushi-rekishi']) {
  const out = [];
  for (const id of deckIds) {
    const d = decks.find((x) => x.id === id);
    if (!d) continue;
    for (const u of d.units || []) {
      const cards = u.cards || [];
      const taken = new Array(cards.length).fill(false);
      for (const t of themes) {
        if (t.deck !== id || t.kai !== u.kai) continue;
        const a = Math.max(1, t.from || 1), b = Math.min(cards.length, t.to || cards.length);
        const cs = [];
        for (let i = a; i <= b; i++) { if (taken[i - 1]) continue; taken[i - 1] = true; cs.push(cards[i - 1]); }
        if (!cs.length) continue;
        out.push({ key: `${id}-${u.kai}-${a}`, deck: id, kai: u.kai, cat: t.cat, region: t.region, era: t.era, label: t.label || u.name || '', unitName: u.name || '', cards: cs });
      }
      const rest = cards.filter((_, i) => !taken[i]);
      if (rest.length) out.push({ key: `${id}-${u.kai}-rest`, deck: id, kai: u.kai, cat: 'other', label: u.name || '', unitName: u.name || '', cards: rest });
    }
  }
  return out;
}

// ---------- 表示 ----------

const tilesHtml = (cards, states) => `<div class="tiles">${cards.map((c) => `<i class="t t${tileLevel(states[c.id])}"></i>`).join('')}</div>`;
const countHtml = (s) => `<div class="th-cnt">${[3, 2, 1, 0].map((l) => `<span><i class="t t${l}"></i>${s.c[l]}</span>`).join('')}<span class="th-tot">／${s.total}まい</span></div>`;
export function legendHtml() {
  return `<div class="tlegend">${[0, 1, 2, 3].map((l) => `<span><i class="t t${l}"></i>${LEVELS[l].label}</span>`).join('')}</div>
    <p class="small">タイル1つがカード1まい。「覚えた」＝次の復習まで21日以上あいたカード、「もうすこし」＝7〜20日。</p>`;
}
const pctBadge = (s) => `<b class="th-pct" style="--h:${heat(s.prog)}">${s.pct}<small>%</small></b>`;
/** テーマ1つ（タップでカードの一覧） */
function themeCard(t, states) {
  const s = summarize(t.cards, states);
  const tag = t.plain || t.kai == null ? '' : t.deck === 'nyushi-rekishi' ? '<span class="th-tag ny">入試</span>' : `<span class="th-tag">第${t.kai}回</span>`;
  return `<details class="th-card ${s.c[3] === s.total && s.total ? 'done' : ''}"><summary>
      <div class="th-h">${tag}<span class="th-name">${esc(t.label)}</span>${pctBadge(s)}</div>
      ${tilesHtml(t.cards, states)}${countHtml(s)}</summary>
      <ul class="th-list">${t.cards.map((c) => `<li><i class="t t${tileLevel(states[c.id])}"></i>${esc(c.q)}</li>`).join('')}</ul>
    </details>`;
}
/** 大きな まとめ（ドーナツ） */
function ringHtml(s, label) {
  const r = 34, C = 2 * Math.PI * r;
  const seg = (from, len, col) => (len > 0 ? `<circle r="${r}" cx="44" cy="44" fill="none" stroke="${col}" stroke-width="14" stroke-dasharray="${(len * C).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-from * C).toFixed(1)}" transform="rotate(-90 44 44)"/>` : '');
  const t = Math.max(1, s.total);
  const f3 = s.c[3] / t, f2 = s.c[2] / t, f1 = s.c[1] / t;
  return `<div class="ring-sum"><svg viewBox="0 0 88 88" width="96" height="96" aria-hidden="true">
      <circle r="${r}" cx="44" cy="44" fill="none" stroke="#ece6f0" stroke-width="14"/>
      ${seg(0, f3, 'var(--t3)')}${seg(f3, f2, 'var(--t2)')}${seg(f3 + f2, f1, 'var(--t1)')}
      <text x="44" y="49" text-anchor="middle" font-size="17" font-weight="900" fill="#5a4660">${s.pct}%</text></svg>
    <div><b>${esc(label)}</b><div class="ring-n">🌟 覚えた <b>${s.c[3]}</b> ／ ${s.total}まい</div>
    <div class="small">もうすこし ${s.c[2]}・学習中 ${s.c[1]}・まだ ${s.c[0]}</div></div></div>`;
}

/** 日本地図（地方の色＝進みぐあい、タイルのふきだし） */
function mapHtml(geo, states) {
  const by = {};
  for (const t of geo) (by[t.region] = by[t.region] || []).push(t);
  const sums = Object.fromEntries(Object.entries(by).map(([r, ts]) => [r, summarize(ts.flatMap((t) => t.cards), states)]));
  const W = 330, H = JAPAN.h + 30;
  const prefs = Object.values(JAPAN.prefs).map((p) => `<path d="${p.d}" fill="${sums[p.r] ? heat(Math.max(8, sums[p.r].prog)) : '#f1edf4'}" stroke="#fff" stroke-width=".7"/>`).join('');
  const [ox, oy, ow, oh] = JAPAN.okinawaBox;
  const bubbles = Object.entries(by).map(([r, ts]) => {
    const meta = REGIONS[r]; if (!meta) return '';
    const s = sums[r];
    const cards = ts.flatMap((t) => t.cards);
    const per = 12, sz = 5.4, gap = 1.3;
    const rows = Math.ceil(cards.length / per);
    const bw = per * (sz + gap) + 10, bh = 26 + rows * (sz + gap) + 4;
    let [bx, by2] = meta.bubble; bx = Math.min(W - bw - 1, Math.max(1, bx)); by2 = Math.min(H - bh - 1, Math.max(1, by2));
    const [cx, cy] = JAPAN.regions[r];
    const tiles = cards.map((c, i) => `<rect x="${bx + 5 + (i % per) * (sz + gap)}" y="${by2 + 24 + Math.floor(i / per) * (sz + gap)}" width="${sz}" height="${sz}" rx="1.3" class="st${tileLevel(states[c.id])}"/>`).join('');
    const ax = bx + bw / 2, ay = by2 + bh / 2;
    return `<g class="mb"><line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="#b9a7c4" stroke-width="1" stroke-dasharray="2 2"/><circle cx="${cx}" cy="${cy}" r="3" fill="#ff6f9c"/>
      <rect x="${bx}" y="${by2}" width="${bw}" height="${bh}" rx="8" fill="#fff" stroke="${heat(Math.max(8, s.prog))}" stroke-width="2"/>
      <text x="${bx + 6}" y="${by2 + 12}" font-size="9" font-weight="700" fill="#5a4660">${esc(meta.short)}</text>
      <text x="${bx + bw - 6}" y="${by2 + 13}" font-size="11" font-weight="900" text-anchor="end" fill="#5a4660">${s.pct}%</text>
      <text x="${bx + 6}" y="${by2 + 21}" font-size="6.5" fill="#9a8aa0">${s.c[3]}/${s.total}まい・${ts.length}テーマ</text>${tiles}</g>`;
  }).join('');
  const empty = Object.keys(REGIONS).filter((r) => !by[r]).map((r) => REGIONS[r].short);
  return `<div class="jmap"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="日本地図">
      <rect x="${ox}" y="${oy}" width="${ow}" height="${oh}" rx="6" fill="none" stroke="#d8cde0" stroke-dasharray="3 2"/>
      ${prefs}${bubbles}
      <text x="${W - 4}" y="${H - 4}" font-size="7" text-anchor="end" fill="#b0a2b8">地図：Natural Earth</text></svg></div>
    ${empty.length ? `<p class="small">まだカードがない地方：${esc(empty.join('・'))}（入ると色がつくよ）</p>` : ''}`;
}

/** 年表（時代ごとのイラストと、テーマのタイル） */
function timelineHtml(hist, states) {
  return `<div class="tl">${ERAS.map((e) => {
    const ts = hist.filter((t) => t.era === e.k);
    const s = summarize(ts.flatMap((t) => t.cards), states);
    return `<section class="era ${ts.length ? '' : 'none'}" style="--ec:${e.c}">
      <div class="era-ic"><span class="e1">${e.e}</span><span class="e2">${e.sub}</span></div>
      <div class="era-body"><div class="era-h"><b>${esc(e.name)}</b><small>${esc(e.y)}</small>${ts.length ? pctBadge(s) : ''}</div>
      ${ts.length ? ts.map((t) => themeCard(t, states)).join('') : '<p class="era-none">まだカードはないよ</p>'}</div></section>`;
  }).join('')}</div>`;
}

/** 社会のページ */
export function socialHtml({ decks, themes, states }) {
  const all = buildThemes(decks, themes);
  const geo = all.filter((t) => t.cat === 'geo');
  const hist = all.filter((t) => t.cat === 'history');
  const other = all.filter((t) => t.cat === 'other');
  const sk = all.filter((t) => t.deck === 'shakai');
  const ny = all.filter((t) => t.deck === 'nyushi-rekishi');
  return `${ringHtml(summarize(sk.flatMap((t) => t.cards), states), '社会のカード ぜんぶ')}
    ${ny.length ? `<p class="small">⛩️ 入試 歴史：覚えた ${summarize(ny.flatMap((t) => t.cards), states).c[3]} ／ ${ny.reduce((a, t) => a + t.cards.length, 0)}まい（年表に「入試」でならんでいるよ）</p>` : ''}
    ${legendHtml()}
    <h2 class="sec">🗾 地理（日本地図）</h2>
    ${mapHtml(geo, states)}
    ${geo.length ? `<div class="th-grid">${geo.map((t) => `<div class="th-wrap"><div class="th-where">📍${esc(REGIONS[t.region]?.short || '')}</div>${themeCard(t, states)}</div>`).join('')}</div>` : ''}
    <h2 class="sec">📜 歴史（年表）</h2>
    ${timelineHtml(hist, states)}
    ${other.length ? `<h2 class="sec">📦 その他</h2><div class="th-grid">${other.map((t) => themeCard(t, states)).join('')}</div>` : ''}`;
}

/** ほかの教科：回（単元）ごとのタイル */
export function unitsHtml(d, states) {
  const ts = (d.units || []).slice().sort((a, b) => (b.kai ?? 0) - (a.kai ?? 0)).map((u) => ({ key: u.doc, deck: d.id, kai: d.plain ? null : u.kai, plain: d.plain, label: u.name || d.name, cards: u.cards || [] })).filter((t) => t.cards.length);
  return `${ringHtml(summarize(ts.flatMap((t) => t.cards), states), `${d.name}のカード ぜんぶ`)}
    ${legendHtml()}
    <div class="th-grid">${ts.map((t) => themeCard(t, states)).join('')}</div>`;
}

// ---------- 塾テスト ----------

export const SUBJ = [
  { k: 'math', name: '算数', c: '#f06bb5' }, { k: 'jp', name: '国語', c: '#3d9bff' },
  { k: 'sci', name: '理科', c: '#22b36b' }, { k: 'soc', name: '社会', c: '#ff8a3d' },
];
const fmt1 = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? v.toFixed(1) : String(v)) : '');
const sign = (v) => (v > 0 ? `+${v.toFixed(1)}` : v < 0 ? `−${Math.abs(v).toFixed(1)}` : '±0');

/** 偏差値の折れ線（series: [{name,c,vals:[number|null]}]） */
export function devChart(labels, series, { h = 170, lo = 35, hi = 65, showVals = false } = {}) {
  const W = 340, L = 26, R = 10, T = 10, B = 26;
  const vals = series.flatMap((s) => s.vals).filter((v) => typeof v === 'number');
  const mn = Math.min(lo, Math.floor(Math.min(...vals) / 5) * 5), mx = Math.max(hi, Math.ceil(Math.max(...vals) / 5) * 5);
  const n = labels.length;
  const x = (i) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + ((mx - v) / (mx - mn)) * (h - T - B);
  let g = '';
  for (let v = mn; v <= mx; v += 5) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 50 ? '#c9b6d4' : '#efe8f3'}" stroke-width="${v === 50 ? 1.4 : 1}"/><text x="${L - 4}" y="${y(v) + 3}" font-size="8" text-anchor="end" fill="#9a8aa0">${v}</text>`;
  const xl = labels.map((l, i) => `<text x="${x(i)}" y="${h - 8}" font-size="${n > 8 ? 7 : 8}" text-anchor="middle" fill="#9a8aa0">${esc(String(l).replace(/（.*）/, ''))}</text>`).join('');
  const lines = series.map((s) => {
    const pts = s.vals.map((v, i) => (typeof v === 'number' ? [x(i), y(v), v] : null));
    const segs = []; let cur = [];
    for (const p of pts) { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } }
    if (cur.length) segs.push(cur);
    return segs.map((sg) => `<polyline points="${sg.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="${s.w || 2}" stroke-linejoin="round"/>`).join('')
      + pts.filter(Boolean).map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${s.w ? 3.2 : 2.5}" fill="${s.c}"/>${showVals ? `<text x="${p[0].toFixed(1)}" y="${(p[1] - 6).toFixed(1)}" font-size="8" text-anchor="middle" fill="${s.c}" font-weight="700">${fmt1(p[2])}</text>` : ''}`).join('');
  }).join('');
  return `<svg viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="偏差値の推移">${g}${xl}${lines}</svg>`;
}

/** 大問ごとの得点率（自分）と平均の得点率 */
function sectionBars(secs) {
  return secs.map((x) => {
    const me = Math.round((x.score / x.max) * 100), av = Math.round((x.avg / x.max) * 100);
    const cls = me - av >= 15 ? 'up' : av - me >= 15 ? 'down' : '';
    return `<div class="sbar ${cls}"><div class="sbar-h"><span>${esc(x.name)}</span><small>${x.score}/${x.max}点・平均${fmt1(x.avg)}</small></div>
      <div class="sbar-b"><span class="me" style="width:${me}%"></span><i class="av" style="left:${av}%"></i></div></div>`;
  }).join('');
}

/** 弱いところに近いカードの回をさがす（大問の名前と回の名前の、共通のことば） */
export function relatedUnits(name, decks) {
  const kws = String(name).split(/[・、\s]/).map((w) => w.replace(/(反応|グラフ|総合|応用|発展|客観|記述|の読み書き|テスト)$/u, '')).filter((w) => w.length >= 2);
  const out = [];
  for (const d of decks) {
    if (!['shakai', 'rika', 'kanji', 'kokugo-chishiki', 'nyushi-rekishi'].includes(d.id)) continue;
    for (const u of d.units || []) if (kws.some((k) => (u.name || '').includes(k))) out.push({ deck: d, unit: u });
  }
  return out.slice(0, 4);
}

const KIND_ICON = { trend: '📈', good: '✅', weak: '⚠️', easy: '🎯' };

/**
 * 塾テストのページ
 * scores: manifest.scores ／ decks・states：カードの覚えぐあい（弱いところとカードをつなぐ） ／ extra：アプリで作った学習のポイント
 */
export function scoresHtml({ scores, decks, states, extra = [] }) {
  const tests = (scores && Array.isArray(scores.tests)) ? scores.tests : [];
  if (!tests.length) return '<p class="done-msg">まだテストの成績が入っていないよ。</p>';
  const last = tests[tests.length - 1], prev = tests.length > 1 ? tests[tests.length - 2] : null;
  const labels = tests.map((t) => t.label);
  const d4 = prev ? last.total4.dev - prev.total4.dev : null;
  const cardOf = (s) => {
    const a = last[s.k]; if (!a) return '';
    const dd = prev && prev[s.k] ? a.dev - prev[s.k].dev : null;
    return `<div class="sc-card" style="--c:${s.c}"><div class="sc-n">${s.name}</div><div class="sc-dev">${fmt1(a.dev)}</div>
      ${dd != null ? `<div class="sc-d ${dd >= 0 ? 'p' : 'm'}">${sign(dd)}</div>` : ''}
      <div class="sc-s">${a.score}/${a.max}点${a.avg != null ? `<br><small>平均 ${fmt1(a.avg)}</small>` : ''}</div></div>`;
  };
  const row = (t) => `<tr><th>${esc(t.label)}</th>${['total4', ...SUBJ.map((s) => s.k)].map((k) => `<td>${t[k] ? `<b>${fmt1(t[k].dev)}</b><small>${t[k].score}</small>` : ''}</td>`).join('')}</tr>`;
  const secs = last.sections || null;
  const pts = (scores.points || []).map((p) => `<li class="pt-${esc(p.k)}"><span>${KIND_ICON[p.k] || '•'}</span>${esc(p.text)}</li>`).join('');
  const ex = extra.map((p) => `<li class="pt-${esc(p.k || 'cards')}"><span>${esc(p.icon || '🃏')}</span><div>${p.html}</div></li>`).join('');
  const notes = scores.notes && Array.isArray(scores.notes.items) ? `<h3 class="sec small-h">📝 ${esc(scores.notes.title || 'メモ')}</h3><ol class="notes">${scores.notes.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '';
  // 弱い大問 → 関係するカードの回
  const rel = new Map();
  if (secs) for (const s of SUBJ) for (const x of secs[s.k] || []) {
    const weak = (x.avg - x.score) / x.max >= 0.1 || (x.miss || []).some((q) => q.rate >= 60 && !q.part);
    if (!weak) continue;
    for (const r of relatedUnits(x.name, decks)) {
      const key = `${r.deck.id}/${r.unit.kai}`;
      if (!rel.has(key)) rel.set(key, { ...r, subj: s.name, secs: [] });
      if (!rel.get(key).secs.includes(x.name)) rel.get(key).secs.push(x.name);
    }
  }
  const links = [...rel.values()].map((r) => {
    const sm = summarize(r.unit.cards || [], states);
    return `<li class="pt-cards"><span>${esc(r.deck.emoji || '📚')}</span><div>「${r.deck.plain ? '' : r.deck.id === 'nyushi-rekishi' ? '入試 歴史 ' : `第${r.unit.kai}回 `}${esc(r.unit.name || '')}」覚えた <b>${sm.pct}%</b>（${sm.c[3]}/${sm.total}まい）<br><small>${esc(r.subj)}：${esc(r.secs.join('・'))}</small></div></li>`;
  });
  return `<section class="sc-top">
      <div class="sc-head"><div><small>${esc(last.label)}のテスト</small><div class="sc-big">4教科 偏差値 <b>${fmt1(last.total4.dev)}</b>${d4 != null ? `<span class="sc-d ${d4 >= 0 ? 'p' : 'm'}">${sign(d4)}</span>` : ''}</div>
        <div class="small">${last.total4.score}/${last.total4.max}点${last.total4.avg != null ? `（平均 ${fmt1(last.total4.avg)}）` : ''}${last.total4.rank ? `・${last.total4.rank}位／${last.total4.n}人` : ''}</div></div></div>
      <div class="sc-cards">${SUBJ.map(cardOf).join('')}</div></section>
    <h2 class="sec">📈 偏差値の推移 <small>${tests.length}回</small></h2>
    <div class="chart">${devChart(labels, [{ name: '4教科', c: '#ff6f9c', w: 3, vals: tests.map((t) => t.total4?.dev ?? null) }], { showVals: true })}</div>
    <div class="chart">${devChart(labels, SUBJ.map((s) => ({ name: s.name, c: s.c, vals: tests.map((t) => t[s.k]?.dev ?? null) })), { h: 190 })}
      <div class="tlegend">${SUBJ.map((s) => `<span><i class="dotc" style="background:${s.c}"></i>${s.name}</span>`).join('')}</div></div>
    ${scores.avgAll ? `<p class="small">これまでの平均の偏差値：4教科 ${fmt1(scores.avgAll.total4)}${scores.avgRecent5 ? `・直近5回 ${fmt1(scores.avgRecent5.total4)}` : ''}</p>` : ''}
    <h2 class="sec">💡 学習のポイント</h2>
    <ul class="pts">${pts}${ex}</ul>
    ${links.length ? `<h3 class="sec small-h">🃏 弱いところに近いカード</h3><ul class="pts">${links.join('')}</ul>` : ''}
    ${notes}
    ${secs ? `<h2 class="sec">🧩 大問ごとの得点（${esc(last.label)}）<small><i class="dotc me"></i>自分 <i class="avl"></i>平均</small></h2>
      ${SUBJ.map((s) => (secs[s.k] || []).length ? `<details class="sbox" ${s.k === 'jp' ? '' : ''}><summary><b style="color:${s.c}">${s.name}</b> <small>${last[s.k] ? `${last[s.k].score}/${last[s.k].max}点` : ''}</small></summary>${sectionBars(secs[s.k])}</details>` : '').join('')}` : ''}
    <h2 class="sec">📋 成績の一覧 <small>上：偏差値　下：得点</small></h2>
    <div class="sc-table"><table><thead><tr><th></th><th>4教科</th>${SUBJ.map((s) => `<th style="color:${s.c}">${s.name}</th>`).join('')}</tr></thead>
      <tbody>${tests.slice().reverse().map(row).join('')}</tbody></table></div>
    <p class="small">成績表に印刷されている数字だけを入れています（ないものは空欄）。</p>`;
}
