// 排剪輯：依節拍和能量決定在哪裡切、放哪個素材、怎麼轉場
import { styleOf } from './styles.mjs?v=1.2';
import { energyAt } from './beat.mjs?v=1.2';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickW = (r, list) => { let s = list.reduce((a, x) => a + x[1], 0) * r(); for (const x of list) if ((s -= x[1]) < 0) return x[0]; return list[list.length - 1][0]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const MIN = 0.28;
let UID = 0;

/** 依節拍切成一格一格；k 越大每格越長 */
function cutSlots(A, st, k) {
  const { beats, dur, per } = A, cuts = [0], halfOk = per > 0.42; let i = 0;
  while (i < beats.length) {
    const t = cuts[cuts.length - 1], e = energyAt(A, t + 0.3);
    let target = k * st.pace * (e > 0.72 ? 0.75 : e > 0.42 ? 1.25 : 2.1);
    if (A.drops.some(d => t >= d - 0.1 && t < d + 2 * per)) target *= 0.6;
    // 從目前位置起，挑長度最接近目標的拍點；強拍優先
    let bj = -1, bv = 1e9;
    for (let j = i; j < beats.length && (bj < 0 || beats[j].t - t < Math.max(per * 2, target * 2.5)); j++) {
      const d = beats[j].t - t; if (d < MIN) continue;
      let v = Math.abs(Math.log(d / target)); const n = beats[j].p;
      v += (n === 0 ? -0.22 : n === 2 ? -0.1 : 0) * (target > per * 1.5 ? 1 : 0.3); v -= 0.08 * beats[j].s;
      if (A.drops.some(x => Math.abs(x - beats[j].t) < 0.06)) v -= 0.8;
      else if (A.drops.some(x => x > t + MIN && x < beats[j].t - 0.06)) v += 2;   // 不要跨過重拍點
      if (v < bv) { bv = v; bj = j; }
    }
    if (bj < 0) break;
    const d = beats[bj].t - t;
    if (halfOk && target < per * 0.6 && d <= per * 1.2 && d / 2 >= MIN) cuts.push(t + d / 2);
    cuts.push(beats[bj].t); i = bj + 1;
  }
  while (cuts.length > 1 && dur - cuts[cuts.length - 1] < Math.max(MIN, Math.min(.6, per))) cuts.pop();   // 最後一格太短就併進去
  return cuts.map((t, i) => [t, i + 1 < cuts.length ? cuts[i + 1] : dur]);
}
/** 影片裡挑一段最精彩、還沒用過的 */
function takeSegment(it, len, used, r) {
  const u = used.get(it.id) || []; used.set(it.id, u);
  if (it.dur <= len + 0.05) { u.push([0, it.dur]); return 0; }
  const S = it.samples || [], step = Math.max(0.1, (it.dur - len) / 80), m0 = Math.min(0.25, (it.dur - len) / 4);
  let best = Math.max(0, (it.dur - len) / 2), bv = -1e9;
  for (let a = m0; a <= it.dur - len - m0 + 1e-6; a += step) {
    let s = 0, n = 0; for (const x of S) if (x.t >= a - 0.15 && x.t <= a + len + 0.15) { s += x.s; n++; }
    let v = n ? s / n : 0.3;
    for (const [p, q] of u) { const ov = Math.min(q, a + len) - Math.max(p, a); if (ov > 0) v -= 0.5 + 1.2 * ov / len; else if (Math.min(Math.abs(a - q), Math.abs(p - a - len)) < 0.5) v -= 0.1; }
    if ((it.scenes || []).some(c => c > a + 0.1 && c < a + len - 0.1)) v -= 0.35;   // 中間有別的剪接點
    v += r() * 0.04; if (v > bv) { bv = v; best = a; }
  }
  u.push([best, best + len]); return best;
}
/** 變速：前快後慢，只在重拍風格用。回傳「影片時間」 */
export function srcTime(L, el) {
  if (L.ramp) { const c = L.len * 0.35; return L.in + (el < c ? el * 1.9 : c * 1.9 + (el - c) * 0.55); }
  return L.in + el * (L.speed || 1);
}
const srcLen = (len, ramp) => ramp ? len * 0.35 * 1.9 + len * 0.65 * 0.55 : len;
const keepOf = (it, ar) => { const a = it.w / it.h; return Math.min(a / ar, ar / a); };
const gridable = (it, ar) => it.type === 'photo' && (ar < 0.9 ? it.w / it.h > 1.15 : ar > 1.2 ? it.w / it.h < 0.87 : false);

function setVideo(L, st, used, r) {
  const { it, len } = L; L.speed = 1; L.hold = 0;
  L.ramp = len > .7 && r() < st.ramp && it.dur > len * 1.1 + .2; let need = srcLen(len, L.ramp);
  if (it.dur < need + .02) { L.ramp = false; L.speed = clamp(it.dur / (len + .05), .5, 1); need = len * L.speed; }
  L.in = takeSegment(it, need, used, r); L.hold = it.dur < need ? 1 : 0;
}
function makeLayer(it, len, n, st, opt, used, r) {
  const L = { it, id: it.id, len, uid: ++UID }, ar = opt.W / opt.H;
  const z = st.kb * (0.7 + .6 * r()), zin = (n + (r() < .5 ? 1 : 0)) % 2 === 0;
  L.z = zin ? [1.02, 1.02 + z] : [1.02 + z, 1.02];
  if (it.type === 'video') { setVideo(L, st, used, r); L.z = [1, 1 + z * .35]; }
  L.pan = [(r() - .5) * .5, (r() - .5) * .5]; L.flip = r() < .5 ? 1 : -1;
  const keep = keepOf(it, ar);
  L.fit = opt.fit === 'fill' ? 'cover' : opt.fit === 'full' ? (keep > .97 ? 'cover' : 'blur') : keep >= .6 ? 'cover' : (it.type === 'photo' && len > 1.3 && n % 2 === 0 && r() < .5 ? 'pan' : 'blur');
  return L;
}

export function makePlan(A, items, opt) {
  const st = styleOf(opt.style), r = rng(opt.seed || 1), ar = opt.W / opt.H;
  const ok = items.filter(x => x.ready && !x.bad); if (!ok.length) return null;
  let pool = ok.filter(x => x.must || !opt.autoPick || !x.weak); if (!pool.length) pool = ok.slice();
  // 順序
  const ord = opt.order || 'time', list = pool.slice();
  if (ord === 'time') list.sort((a, b) => a.date - b.date || a.idx - b.idx); else list.sort((a, b) => a.idx - b.idx);
  if (ord === 'mix') shuffle(list, r);
  // 影片可以用好幾段
  const maxSeg = list.length <= 3 ? 40 : list.length < 12 ? 6 : 3, units = [];
  list.forEach((it, i) => { const m = it.type === 'video' ? clamp(Math.round(it.dur / 4), 1, maxSeg) : 1; for (let k = 0; k < m; k++) units.push({ it, pos: ord === 'mine' ? i + k * .001 : i + k * 1.7 + (k ? .1 : 0), k }); });
  units.sort((a, b) => a.pos - b.pos); let seq = units;
  // 格數盡量跟素材數一樣多
  const base = { slow: 1.6, auto: 1, fast: .62 }[opt.pace] || 1, want = list.length + Math.round((seq.length - list.length) * .5);
  const naturalS = cutSlots(A, st, base), natural = naturalS.length;
  let slots = naturalS, lo = base * (base === 1 ? .5 : .8), hi = base * 1.7;
  for (let i = 0; i < 14 && slots.length !== want; i++) { const k = Math.sqrt(lo * hi), s = cutSlots(A, st, k); if (Math.abs(s.length - want) < Math.abs(slots.length - want)) slots = s; if (s.length > want) lo = k; else hi = k; }
  // 素材很少時，節奏不要被拉得太慢
  if (want < natural * 0.6) slots = cutSlots(A, st, base * 1.2);
  // 一定要放得下「必用」
  const mustN = seq.filter(u => u.it.must && !u.k).length;
  while (slots.length < mustN) { let m = -1; slots.forEach(([a, b], i) => { if (b - a >= 2 * MIN && (m < 0 || b - a > slots[m][1] - slots[m][0])) m = i; }); if (m < 0) break; const [a, b] = slots[m]; slots = [...slots.slice(0, m), [a, (a + b) / 2], [(a + b) / 2, b], ...slots.slice(m + 1)]; }
  // 拼貼：方向和畫面不同的照片，可以兩三張放一格
  let extra = seq.length - slots.length; const packed = extra > 0, groups = [];
  for (let i = 0, q = 0; i < slots.length; i++) {
    const len = slots[i][1] - slots[i][0], n = ar > 1.2 ? 3 : (len > 1.4 && r() < .5 ? 3 : 2), part = seq.slice(q, q + n); let g = 1;
    if (opt.grid !== false && len >= 0.7 && i > 0 && part.length === n && part.every(u => gridable(u.it, ar)) && (packed ? extra > 0 : r() < st.grid)) { g = n; extra -= n - 1; }
    groups.push(g); q += g;
  }
  // 還是放不下 → 丟分數最低的（影片第 2、3 段先丟，必用的最後）
  const cap = groups.reduce((s, g) => s + g, 0);
  if (seq.length > cap) {
    const rank = seq.map((u, i) => ({ i, v: (u.it.must && !u.k ? 100 : 0) - (u.k ? 5 + u.k : 0) + (u.it.score || 0) })).sort((a, b) => b.v - a.v);
    const keep = new Set(rank.slice(0, cap).map(x => x.i)); seq = seq.filter((u, i) => keep.has(i));
  }
  // 一輪用完就再來一輪（避免連續同一個）
  const queue = seq.slice(); let pass = 1;
  const refill = () => {
    pass++; const s = [...new Set(seq.map(u => u.it))]; if (ord === 'mix') shuffle(s, r);
    queue.push(...s.map(it => ({ it, k: 9 })));
  };
  const next = avoid => {
    if (!queue.length) refill();
    let j = queue.findIndex(u => !avoid.includes(u.it.id)); if (j < 0 || j > 3 || ord === 'mine') j = 0;
    return queue.splice(j, 1)[0];
  };
  const used = new Map(), seen = new Map(), shots = []; let lastKind = '', lastIds = [];
  slots.forEach(([t0, t1], i) => {
    const len = t1 - t0, drop = i > 0 && A.drops.some(d => Math.abs(d - t0) < 0.08), layers = [], ids = [];
    for (let c = 0; c < groups[i]; c++) {
      if (groups[i] > 1 && c && !(queue.length && gridable(queue[0].it, ar))) break;
      const u = next(c ? ids : lastIds); ids.push(u.it.id); const n = seen.get(u.it.id) || 0; seen.set(u.it.id, n + 1);
      layers.push(makeLayer(u.it, len, n, st, opt, used, r));
      if (groups[i] > 1 && !gridable(u.it, ar)) break;
    }
    lastIds = ids;
    if (layers.length > 1) layers.forEach((L, c) => { L.fit = 'cover'; L.cell = ar < 1 ? [0, c / layers.length, 1, 1 / layers.length] : [c / layers.length, 0, 1 / layers.length, 1]; L.delay = Math.min(.16, len * .16) * c; L.side = c % 2 ? 1 : -1; });
    else if (st.frame && (st.frame === 3 || (layers[0].it.type === 'photo' && (st.frame === 2 || i % 3 !== 2)))) { layers[0].frame = st.frame; layers[0].rot = (r() - .5) * .12; }
    // 轉場
    let tr = { type: 'cut', d: 0, dir: [1, 0], rnd: 0 };
    if (i > 0) {
      const prevLen = slots[i - 1][1] - slots[i - 1][0], e = energyAt(A, t0 + .2);
      let ty = drop ? st.drop[Math.floor(r() * st.drop.length)] : pickW(r, st.trans);
      if (!drop && ty !== 'cut' && ty === lastKind) ty = pickW(r, st.trans);
      if (opt.trans === 'cut') ty = 'cut';
      if (Math.min(len, prevLen) < 0.34 && !['flash', 'glitch'].includes(ty)) ty = 'cut';
      const d = ty === 'cut' ? 0 : Math.min(st.td * (drop ? 1.25 : 1) * (e > .75 ? .85 : 1.1), Math.min(len, prevLen) * .6);
      const s = r() < .5 ? 1 : -1; tr = { type: ty, d, dir: r() < (ar < 1 ? .5 : .75) ? [s, 0] : [0, s], rnd: r() }; lastKind = ty;
    }
    shots.push({ t0, t1, layers, tr, drop });
  });
  // 「一定要用」的萬一沒排到，換掉一格分數最低、不是必用的
  for (const it of ok.filter(x => x.must && !shots.some(s => s.layers.some(l => l.id === x.id)))) {
    const c = shots.filter(s => s.layers.length === 1 && !s.layers[0].it.must).sort((a, b) => a.layers[0].it.score - b.layers[0].it.score)[0]; if (!c) break;
    c.layers = [makeLayer(it, c.t1 - c.t0, 0, st, opt, used, r)];
  }
  const usedIds = new Set(shots.flatMap(s => s.layers.map(l => l.id)));
  return { shots, unused: ok.filter(x => !usedIds.has(x.id)).map(x => x.id), natural, passes: pass, dur: A.dur };
}
/** 換掉某一格的素材 */
export function replaceLayer(L, it, opt) {
  const st = styleOf(opt.style), N = makeLayer(it, L.len, 0, { ...st, ramp: 0 }, opt, new Map(), Math.random);
  if (L.cell) { N.cell = L.cell; N.delay = L.delay; N.side = L.side; N.fit = 'cover'; }
  if (L.frame && (it.type === 'photo' || L.frame === 3)) { N.frame = L.frame; N.rot = L.rot; }
  return N;
}
