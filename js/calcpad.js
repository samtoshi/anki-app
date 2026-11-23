// 計算メモ（問題の下の余白）：指やペンで自由に書ける。答え合わせ（読み取り・採点）には使わない
// - 書いたものは保存しない。次のカードになると消える（画面ごと作りなおすため）
// - ペン・指・マウス。ペンがあるときは、手のひらがふれても線にならないよう指を無視する
export const CALC_DECKS = ['rika']; // 計算メモを出す教科（今は理科だけ。ほかの教科も card.calc があればここに足すだけで出る）

/** このカードで計算メモを出すか */
export function wantsCalc(card, deck, decks = CALC_DECKS) {
  return !!(card && card.calc && deck && decks.includes(deck.id));
}

export class CalcPad {
  constructor(root, { height } = {}) {
    this.root = root;
    this.strokes = [];
    this.penSeen = false;
    this.open = true;
    root.innerHTML = `<div class="calc-h"><b>🧮 計算メモ</b>
        <span class="calc-btns"><button type="button" class="btn soft mini" data-c="undo" aria-label="ひとつもどす">↩︎</button><button type="button" class="btn soft mini" data-c="clear">🧽 けす</button><button type="button" class="btn soft mini" data-c="fold" aria-label="たたむ">▲</button></span></div>
      <small class="calc-note">指やペンで計算を書いてね（答え合わせには使わないよ）</small>
      <div class="calc-area"><canvas aria-label="計算メモ"></canvas></div>`;
    this.area = root.querySelector('.calc-area');
    this.cv = root.querySelector('canvas');
    this.ctx = this.cv.getContext('2d');
    this.h = height || Math.round(Math.max(220, Math.min(420, (globalThis.innerHeight || 700) * 0.38)));
    this.area.style.height = this.h + 'px';
    root.querySelector('[data-c="clear"]').onclick = () => this.clear();
    root.querySelector('[data-c="undo"]').onclick = () => { this.strokes.pop(); this.redraw(); };
    const fold = root.querySelector('[data-c="fold"]');
    fold.onclick = () => { this.open = !this.open; root.classList.toggle('folded', !this.open); fold.textContent = this.open ? '▲' : '▼'; if (this.open) this.resize(); };
    this.onDown = this.onDown.bind(this); this.onMove = this.onMove.bind(this); this.onUp = this.onUp.bind(this);
    this.cv.addEventListener('pointerdown', this.onDown);
    this.cv.addEventListener('pointermove', this.onMove);
    this.cv.addEventListener('pointerup', this.onUp);
    this.cv.addEventListener('pointercancel', this.onUp);
    this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.resize()) : null;
    if (this.ro) this.ro.observe(this.area);
    this.resize();
  }
  resize() {
    const r = this.area.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(3, globalThis.devicePixelRatio || 1);
    this.w = r.width; this.hh = r.height;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.cv.style.width = r.width + 'px'; this.cv.style.height = r.height + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.redraw();
  }
  pt(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.pressure || 0.5]; }
  onDown(e) {
    if (e.pointerType === 'pen') this.penSeen = true;
    if (this.penSeen && e.pointerType === 'touch') return; // ペンを使っているときは手のひらを無視
    e.preventDefault();
    try { this.cv.setPointerCapture(e.pointerId); } catch {}
    this.cur = { id: e.pointerId, pen: e.pointerType === 'pen', pts: [this.pt(e)] };
    this.strokes.push(this.cur);
    this.redraw();
  }
  onMove(e) {
    if (!this.cur || e.pointerId !== this.cur.id) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) this.cur.pts.push(this.pt(ev));
    this.drawStroke(this.cur, Math.max(0, this.cur.pts.length - evs.length - 1));
  }
  onUp(e) { if (this.cur && e.pointerId === this.cur.id) this.cur = null; }
  drawStroke(s, from = 0) {
    const c = this.ctx, p = s.pts;
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#3a3150';
    if (p.length === 1) { c.beginPath(); c.arc(p[0][0], p[0][1], 1.6, 0, Math.PI * 2); c.fillStyle = '#3a3150'; c.fill(); return; }
    for (let i = Math.max(1, from); i < p.length; i++) {
      c.lineWidth = s.pen ? 1.4 + p[i][2] * 2.2 : 2.6;
      c.beginPath(); c.moveTo(p[i - 1][0], p[i - 1][1]); c.lineTo(p[i][0], p[i][1]); c.stroke();
    }
  }
  redraw() {
    if (!this.w) return;
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.hh);
    // うすい方眼（筆算しやすいように）
    c.strokeStyle = '#efe6f3'; c.lineWidth = 1;
    for (let x = 24; x < this.w; x += 24) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, this.hh); c.stroke(); }
    for (let y = 24; y < this.hh; y += 24) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(this.w, y + 0.5); c.stroke(); }
    for (const s of this.strokes) this.drawStroke(s);
  }
  clear() { this.strokes = []; this.cur = null; this.redraw(); }
  isEmpty() { return !this.strokes.length; }
  destroy() { if (this.ro) this.ro.disconnect(); this.strokes = []; this.root.innerHTML = ''; }
}
