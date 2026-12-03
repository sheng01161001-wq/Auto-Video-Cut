// 歌詞樣式、片頭片尾字：畫在透明圖層上
import { fontOf, css, loadKtvFonts, bumpFont } from './fonts.mjs?v=2.5';

export const LYR = [
  ['off', '不放歌詞'], ['sub', '淡入字幕'], ['ktv', '逐字變色'], ['two', '兩行輪唱'], ['pop', '逐字彈跳'], ['type', '打字機'], ['big', '大字卡點'], ['roll', '滾動三行'], ['neon', '霓虹發光'], ['box', '色塊字幕'], ['outline', '空心描邊'], ['soft', '柔光飄入'], ['wave', '波浪起伏'], ['glitch', '故障抖動'], ['vert', '直排詩句'],
];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = x => 1 - (1 - clamp(x)) ** 3;
const back = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
let handP;
/** 載入用到的字型（原本的手寫字要兩個檔） */
export async function loadFonts(base, ids) {
  if (ids.includes('hand')) await (handP ||= Promise.all([['MV Zen', 'ZenKurenaido-Regular'], ['MV Jason', 'JasonHandwriting2']].map(async ([n, f]) => { const ff = new FontFace(n, `url(${new URL(`fonts/${f}.woff2`, base)})`); await ff.load(); (self.fonts || document.fonts).add(ff); bumpFont(); })).catch(e => { handP = null; throw new Error('手寫字型下載失敗，請確認網路再試一次'); }));
  await loadKtvFonts(base, ids);
}
/** 每個字開始唱的時間 */
function starts(c, ch) {
  if (c.ct && c.ct.length === ch.length) return c.ct;
  const d = Math.min(c.e - c.s, ch.length * .34); return ch.map((_, i) => c.s + d * i / Math.max(1, ch.length));
}
/** 斷行：有空格先從空格斷，太長才從中間切 */
function wrap(x, text, maxW) {
  if (x.measureText(text).width <= maxW) return [text];
  const sp = []; for (let i = 1; i < text.length - 1; i++) if (text[i] === ' ') sp.push(i);
  if (sp.length) { const mid = text.length / 2, k = sp.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0]; return [...wrap(x, text.slice(0, k), maxW), ...wrap(x, text.slice(k + 1), maxW)]; }
  const ch = [...text]; if (ch.length < 4) return [text]; const k = Math.ceil(ch.length / 2); return [...wrap(x, ch.slice(0, k).join(''), maxW), ...wrap(x, ch.slice(k).join(''), maxW)];
}
/** 把一句排成一個一個字的位置 → {g:[{c,x,y,w,i}], fs, top, bot} */
function layout(x, L, text, W, H, fs0, cy, anchor = 'mid') {
  let fs = fs0, rows; for (let k = 0; k < 5; k++) { x.font = css(L.f, fs); rows = wrap(x, text, W * .88); if (rows.length <= 2 && rows.every(r => x.measureText(r).width <= W * .92)) break; fs *= .86; }
  const lh = fs * 1.32, tot = rows.length * lh, y0 = anchor === 'bottom' ? cy - tot : anchor === 'top' ? cy : cy - tot / 2, g = []; let i = 0, src = [...text];
  rows.forEach((r, j) => { let px = (W - x.measureText(r).width) / 2; for (const c of r) { while (i < src.length && src[i] !== c) i++; const w = x.measureText(c).width; g.push({ c, x: px + w / 2, y: y0 + (j + .5) * lh, w, i, row: j }); px += w; i++; } });
  return { g, fs, top: y0, bot: y0 + tot, rows };
}
const posY = (L, H) => L.pos === 'top' ? [H * .14, 'top'] : L.pos === 'mid' ? [H * .5, 'mid'] : [H * (H > L.W ? .83 : .9), 'bottom'];
function put(x, L, c, px, py, fs, fill, o = {}) {
  x.font = css(L.f, fs); x.lineJoin = 'round';
  if (o.edge !== 0) { x.strokeStyle = o.edgeCol || L.edge; x.lineWidth = fs * (o.edge ?? .14); x.strokeText(c, px, py); }
  if (L.f.fat) { x.strokeStyle = fill; x.lineWidth = fs * L.f.fat; x.strokeText(c, px, py); }
  x.fillStyle = fill; x.fillText(c, px, py);
}
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };

/** 畫歌詞。L：{style,cues,font,color,hi,pos,size}；beat：0～1 節拍強度。有畫東西就回傳 true */
export function drawLyrics(x, W, H, t, L0, beat = 0) {
  if (!L0 || L0.style === 'off' || !L0.cues?.length) return false;
  const L = { ...L0, f: fontOf(L0.font), W, edge: lum(L0.color) > .45 ? 'rgba(0,0,0,.82)' : 'rgba(255,255,255,.92)' }, S = Math.min(W, H), cs = L.cues, st = L.style;
  let k = -1; for (let i = 0; i < cs.length; i++) { if (cs[i].s <= t + .15) k = i; else break; }
  if (st === 'roll') return roll(x, W, H, t, L, k, S);
  if (st === 'two') return two(x, W, H, t, L, k, S);
  if (k < 0) return false;
  const c = cs[k], nx = cs[k + 1], end = Math.min(c.e + .6, nx ? Math.max(c.e, nx.s - .05) : c.e + .6); if (t > end || !c.text) return false;
  const ch = [...c.text], ts = starts(c, ch), inn = clamp((t - c.s + .15) / .28), out = clamp((end - t) / .22), [py, an] = posY(L, H), fs0 = S * .078 * L.size;
  x.save(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = out;
  if (st === 'vert') {
    const cols = c.text.split(' ').flatMap(s => { const q = [...s], o = []; while (q.length) o.push(q.splice(0, 9)); return o; }).slice(0, 4), fs = S * .082 * L.size, lh = fs * 1.22, x0 = L.pos === 'mid' ? W / 2 + (cols.length - 1) * fs * .75 : L.pos === 'top' ? W * .86 : W * .17 + (cols.length - 1) * fs * 1.5; let n = 0;
    const y0 = H * (H > W ? .2 : .16); cols.forEach((col, j) => { col.forEach((q, i) => { const a = ease((t - c.s + .1 - n++ * .07) / .5); if (a > 0) { x.globalAlpha = a * out; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = fs * .2; put(x, L, q, x0 - j * fs * 1.5, y0 + i * lh + (1 - a) * fs * .3, fs, L.color, { edge: .06 }); } }); n++; }); x.restore(); return true;
  }
  if (st === 'big') {
    // 一小塊一小塊換，字很大
    const parts = []; let buf = '', b0 = 0; ch.forEach((q, i) => { if (q === ' ') { if (buf && (buf.length >= 2 || !/[a-z0-9]/i.test(buf))) { parts.push([buf, b0]); buf = ''; } else if (buf) buf += ' '; return; } if (!buf) b0 = i; buf += q; const cap = /[a-z0-9]/i.test(buf) ? 12 : 5; if ([...buf].length >= cap && (/[^a-z0-9']/i.test(q) || /[^a-z0-9']/i.test(ch[i + 1] || ' ')) && ch.length - i > 2) { parts.push([buf, b0]); buf = ''; } }); if (buf) parts.push([buf, b0]);
    let p = 0; parts.forEach((q, i) => { if (ts[q[1]] <= t + .06) p = i; }); if (!parts.length) { x.restore(); return false; } const [s, i0] = parts[p], a = clamp((t - ts[i0] + .1) / .16); let fs = S * .2 * L.size; x.font = css(L.f, fs); const w = x.measureText(s).width; if (w > W * .88) fs *= W * .88 / w;
    const z = (1.35 - .35 * ease(a)) * (1 + beat * .06); x.translate(W / 2, L.pos === 'top' ? H * .22 : L.pos === 'bottom' ? H * .76 : H / 2); x.rotate((p % 2 ? 1 : -1) * .025 * (1 - ease(a))); x.scale(z, z); x.globalAlpha = out * Math.min(1, a * 2); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = fs * .12; x.shadowOffsetY = fs * .04; put(x, L, s, 0, 0, fs, p % 2 ? L.hi : L.color, { edge: .1 }); x.restore(); return true;
  }
  const lay = layout(x, L, c.text, W, H, fs0, py, an), fs = lay.fs;
  if (st === 'box') { x.globalAlpha = out * inn; const pad = fs * .3; lay.rows.forEach((r, j) => { x.font = css(L.f, fs); const w = x.measureText(r).width * ease(inn * 1.2), y = lay.top + j * fs * 1.32; x.fillStyle = L.hi; x.beginPath(); x.roundRect((W - w) / 2 - pad, y + fs * .04, w + pad * 2, fs * 1.24, fs * .16); x.fill(); }); const bc = lum(L.hi) > .5 ? '#14161a' : '#ffffff'; if (inn > .4) { x.globalAlpha = out * clamp(inn * 2 - .8); for (const q of lay.g) put(x, L, q.c, q.x, q.y, fs, bc, { edge: 0 }); } x.restore(); return true; }
  if (st === 'sub' || st === 'ktv') {
    x.globalAlpha = out * inn; x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * .15;
    for (const q of lay.g) put(x, L, q.c, q.x, q.y, fs, L.color);
    if (st === 'ktv') { x.shadowBlur = 0; const eh = lum(L.hi) > .45 ? 'rgba(0,0,0,.82)' : 'rgba(255,255,255,.95)'; for (const q of lay.g) { const a = ts[q.i] ?? c.s, b = ts[q.i + 1] ?? Math.max(a + .2, Math.min(c.e, a + .8)), p = clamp((t - a) / Math.max(.08, b - a)); if (p <= 0) continue; x.save(); x.beginPath(); x.rect(q.x - q.w / 2 - fs * .02, q.y - fs, (q.w + fs * .04) * p, fs * 2); x.clip(); put(x, L, q.c, q.x, q.y, fs, L.hi, { edgeCol: eh }); x.restore(); } }
    x.restore(); return true;
  }
  if (st === 'soft') { for (const q of lay.g) { const a = ease((t - c.s + .15 - q.i * .045) / .7); if (a <= 0) continue; x.globalAlpha = out * a; x.shadowColor = L.hi; x.shadowBlur = fs * (.5 * (1 - a) + .18); put(x, L, q.c, q.x + (1 - a) * fs * .5, q.y, fs, L.color, { edge: .05 }); } x.restore(); return true; }
  if (st === 'neon') { const fl = t - c.s < .35 ? (Math.sin(t * 90) > -.2 ? 1 : .35) : 1; x.globalAlpha = out * inn * fl; for (const b of [.7, .35]) { x.shadowColor = L.hi; x.shadowBlur = fs * b * (1 + beat * .5); for (const q of lay.g) put(x, L, q.c, q.x, q.y, fs, L.color, { edge: .07, edgeCol: L.hi }); } x.restore(); return true; }
  if (st === 'outline') { x.globalAlpha = out * inn; for (const q of lay.g) { const on = t >= ts[q.i] - .03; x.font = css(L.f, fs); x.lineJoin = 'round'; x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = fs * .11; x.strokeText(q.c, q.x, q.y); x.strokeStyle = L.color; x.lineWidth = fs * .05; x.strokeText(q.c, q.x, q.y); if (on) { x.globalAlpha = out * inn * ease((t - ts[q.i] + .03) / .2); x.fillStyle = L.hi; x.fillText(q.c, q.x, q.y); x.globalAlpha = out * inn; } } x.restore(); return true; }
  if (st === 'glitch') { x.globalAlpha = out * inn; const k2 = t - c.s < .3 || beat > .55 ? 1 : .18; for (const q of lay.g) { const jx = Math.sin(t * 61 + q.i * 13) * fs * .07 * k2, jy = Math.cos(t * 47 + q.i * 7) * fs * .03 * k2; put(x, L, q.c, q.x - fs * .05 * k2 + jx, q.y, fs, '#00e5ff', { edge: 0 }); put(x, L, q.c, q.x + fs * .05 * k2 - jx, q.y, fs, '#ff2d6f', { edge: 0 }); put(x, L, q.c, q.x + jx * .4, q.y + jy, fs, L.color, { edge: .05 }); } x.restore(); return true; }
  for (const q of lay.g) { // pop、type、wave
    const a = t - ts[q.i] + (st === 'wave' ? .5 : .06); if (a <= 0 && st !== 'wave') continue;
    x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = fs * .14;
    if (st === 'pop') { const z = Math.max(.01, back(a / .26)); x.translate(q.x, q.y); x.scale(z, z); put(x, L, q.c, 0, 0, fs, a < .35 ? L.hi : L.color); }
    else if (st === 'type') { put(x, L, q.c, q.x, q.y, fs, L.color); if (q === lay.g.filter(v => t - ts[v.i] + .06 > 0).pop() && Math.floor(t * 4) % 2 === 0) { x.fillStyle = L.hi; x.fillRect(q.x + q.w / 2 + fs * .05, q.y - fs * .48, fs * .07, fs * .96); } }
    else { x.globalAlpha = out * inn; put(x, L, q.c, q.x, q.y + Math.sin(t * 4.5 - q.i * .55) * fs * .13, fs, t >= ts[q.i] ? L.hi : L.color); }
    x.restore();
  }
  x.restore(); return true;
}
function roll(x, W, H, t, L, k, S) {
  const cs = L.cues, cy = L.pos === 'top' ? H * .25 : L.pos === 'mid' ? H * .5 : H * .74, fs = S * .07 * L.size, lh = fs * 1.75; if (k < 0 && cs[0].s - t > 3) return false;
  if (k === cs.length - 1 && t > cs[k].e + 1.2) return false; if (k >= 0 && cs[k + 1] && t > cs[k].e + 2.5 && cs[k + 1].s - t > 3) return false;
  const p = k < 0 ? -1 : k - 1 + ease((t - cs[k].s + .15) / .45); x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = Math.max(0, Math.floor(p) - 1); i <= Math.min(cs.length - 1, Math.ceil(p) + 1); i++) { const d = i - p, a = clamp(1 - Math.abs(d) * .62), on = clamp(1 - Math.abs(d)); let f = fs * (.78 + .26 * on); x.font = css(L.f, f); const w = x.measureText(cs[i].text).width; if (w > W * .9) f *= W * .9 / w; x.globalAlpha = Math.max(0, a * clamp(2 - Math.abs(d))); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = f * .15; put(x, L, cs[i].text, W / 2, cy + d * lh, f, on > .5 ? L.hi : L.color, { edge: .1 }); }
  x.restore(); return true;
}
function two(x, W, H, t, L, k, S) { // 單數句在上左、雙數句在下右，唱到才變色
  const cs = L.cues, i = Math.max(0, k), pair = i - i % 2, done = k >= 0 && t > cs[i].e + .4, A = [pair, pair + 1];
  if (done && i % 2 === 0) A[0] = cs[pair + 1] ? pair : -1;
  if (done && i % 2 === 1 && cs[i + 1] && cs[i + 1].s - t < 3) { A[0] = i + 1; A[1] = i + 2; }
  if (k < 0 && cs[0].s - t > 3) return false; if (k >= 0 && t > cs[i].e + 1 && !(cs[i + 1] && cs[i + 1].s - t < 3)) return false;
  const fs0 = S * .074 * L.size, base = L.pos === 'top' ? H * .13 : L.pos === 'mid' ? H * .44 : H * (H > W ? .74 : .77), eh = lum(L.hi) > .45 ? 'rgba(0,0,0,.82)' : 'rgba(255,255,255,.95)'; x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
  A.forEach((n, r) => {
    const c = cs[n]; if (!c?.text) return; let fs = fs0; x.font = css(L.f, fs); let w = x.measureText(c.text).width; if (w > W * .86) { fs *= W * .86 / w; x.font = css(L.f, fs); w = x.measureText(c.text).width; }
    const ch = [...c.text], ts = starts(c, ch); let px = r ? W * .94 - w : W * .06; const y = base + r * fs0 * 1.6; x.font = css(L.f, fs); const ws = ch.map(q => x.measureText(q).width);
    ch.forEach((q, j) => { const cx = px + ws[j] / 2; put(x, L, q, cx, y, fs, L.color); const a = ts[j], b = ts[j + 1] ?? Math.max(a + .2, Math.min(c.e, a + .8)), p = clamp((t - a) / Math.max(.08, b - a)); if (p > 0) { x.save(); x.beginPath(); x.rect(px - fs * .02, y - fs, (ws[j] + fs * .04) * p, fs * 2); x.clip(); put(x, L, q, cx, y, fs, L.hi, { edgeCol: eh }); x.restore(); } px += ws[j]; });
  });
  x.restore(); return true;
}
/** 片頭、片尾的大字 */
export function drawTitle(x, W, H, arr, t, len, cy, fontId, styleId) {
  const S = Math.min(W, H), F = fontOf(fontId), hard = ['beat', 'hype', 'glitch', 'velocity', 'cyber', 'speed', 'strobe', 'epic', 'party'].includes(styleId), lines = arr.filter(a => a[0]), rows = [];
  x.save(); x.textBaseline = 'middle'; x.lineJoin = 'round';
  for (const [s, k] of lines) { let fs = S * .125 * k; const sp = .04, wOf = f => { x.font = css(F, f); return [...s].reduce((a, c) => a + x.measureText(c).width + f * sp, -f * sp); }; let w = wOf(fs); if (w > W * .86) { fs *= W * .86 / w; w = wOf(fs); } rows.push({ s, fs, w, sp }); }
  let y = cy - rows.reduce((a, r) => a + r.fs * 1.5, 0) / 2, n = 0; const out = clamp((len - t) / .4); x.textAlign = 'center';
  for (const r of rows) {
    let px = (W - r.w) / 2; y += r.fs * .75;
    for (const c of r.s) {
      x.font = css(F, r.fs); const k = ease((t - .15 - n * (hard ? .035 : .06)) / (hard ? .22 : .55)), cw = x.measureText(c).width; n++;
      if (k > 0) {
        x.save(); x.globalAlpha = k * out; x.translate(px + cw / 2, y + (hard ? 0 : (1 - k) * r.fs * .35)); if (hard) { const z = 1 + (1 - k) * 1.2; x.scale(z, z); }
        x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = r.fs * .22; x.shadowOffsetY = r.fs * .04;
        if (styleId === 'glitch') { x.shadowBlur = 0; x.fillStyle = '#00e5ff'; x.fillText(c, -r.fs * .04, 0); x.fillStyle = '#ff2d6f'; x.fillText(c, r.fs * .04, 0); }
        if (F.fat) { x.strokeStyle = '#fff'; x.lineWidth = r.fs * F.fat; x.strokeText(c, 0, 0); } x.fillStyle = '#fff'; x.fillText(c, 0, 0); x.restore();
      }
      px += cw + r.fs * r.sp;
    }
    y += r.fs * .75;
  }
  x.restore();
}
