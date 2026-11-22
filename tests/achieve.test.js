import test from 'node:test';
import assert from 'node:assert/strict';
import { tileLevel, summarize, buildThemes, heat, scoresHtml, socialHtml, unitsHtml, relatedUnits } from '../js/achieve.js';

test('タイルの4段階：まだ／学習中／もうすこし／覚えた', () => {
  assert.equal(tileLevel(undefined), 0);
  assert.equal(tileLevel({ seen: 0, interval: 30 }), 0);
  assert.equal(tileLevel({ seen: 1, interval: 1 }), 1);
  assert.equal(tileLevel({ seen: 3, interval: 7 }), 2);
  assert.equal(tileLevel({ seen: 5, interval: 21 }), 3);
});

test('まとめ：覚えた割合と色', () => {
  const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const s = summarize(cards, { a: { seen: 1, interval: 30 }, b: { seen: 1, interval: 8 }, c: { seen: 1, interval: 1 } });
  assert.deepEqual(s.c, [1, 1, 1, 1]);
  assert.equal(s.pct, 25);
  assert.equal(summarize([], {}).pct, 0);
  assert.equal(heat(0), '#ece6f0');
  assert.notEqual(heat(80), heat(10));
});

const decks = [
  { id: 'shakai', name: '社会', units: [{ kai: 1, name: '日本のはじまり', cards: [1, 2, 3, 4, 5].map((i) => ({ id: 's1-0' + i, q: 'q' + i })) }, { kai: 9, name: 'ふしぎ', cards: [{ id: 's9-01', q: 'x' }] }] },
  { id: 'rika', name: '理科', emoji: '🔬', units: [{ kai: 26, name: '中和1', cards: [{ id: 'r26-01', q: 'y' }] }] },
];

test('テーマ：番号のはんいで地理・歴史に分ける。書いていないカードは「その他」', () => {
  const th = buildThemes(decks, [
    { deck: 'shakai', kai: 1, to: 3, cat: 'history', era: 'jomon' },
    { deck: 'shakai', kai: 1, from: 4, cat: 'geo', region: 'hokkaido', label: '北海道' },
  ]);
  assert.deepEqual(th.map((t) => [t.cat, t.cards.length]), [['history', 3], ['geo', 2], ['other', 1]]);
  assert.equal(th[1].label, '北海道');
  const html = socialHtml({ decks, themes: [{ deck: 'shakai', kai: 1, cat: 'geo', region: 'hokkaido' }], states: {} });
  assert.match(html, /日本地図/); assert.match(html, /旧石器・縄文時代/); assert.match(html, /その他/);
  assert.match(unitsHtml(decks[1], {}), /中和1/);
});

test('塾テスト：データがないときは空のおしらせ。弱いところに近いカードの回をさがす', () => {
  assert.match(scoresHtml({ scores: null, decks, states: {} }), /まだ/);
  assert.equal(relatedUnits('中和反応', decks)[0].unit.name, '中和1');
  const t = (dev) => ({ label: 'x', total4: { score: 1, max: 500, dev }, math: { score: 1, max: 150, dev }, jp: { score: 1, max: 150, dev }, sci: { score: 1, max: 100, dev }, soc: { score: 1, max: 100, dev } });
  const html = scoresHtml({ scores: { tests: [t(45), t(50.5)], points: [{ k: 'weak', text: '<b>' }] }, decks, states: {} });
  assert.match(html, /\+5\.5/); assert.ok(html.includes('&lt;b&gt;'));
});
