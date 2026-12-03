// 排剪輯：依節拍和能量決定在哪裡切、放哪個素材、怎麼轉場
import { effStyle } from './styles.mjs?v=2.7';
import { energyAt } from './beat.mjs?v=2.7';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pickW = (r, list) => { let s = list.reduce((a, x) => a + x[1], 0) * r(); for (const x of list) if ((s -= x[1]) < 0) return x[0]; return list[list.length - 1][0]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const MIN = 0.28;
let UID = 0;
// 轉場變化：同一個轉場不連續出現、直接切最多連 2 次、每次排版另外加 3 種同調性的轉場；同一支影片切下一小段也偶爾加短轉場
const FAST_X = ['zblur', 'streak', 'chroma', 'shake', 'whip', 'zoom', 'flash', 'glitch', 'stretch', 'spin'], SOFT_X = ['fade', 'blur', 'leak', 'noise', 'lens', 'frost', 'double', 'burn', 'push', 'rays'];
const QUICK_F = ['zoom', 'whip', 'flash', 'zblur', 'shake', 'chroma'], QUICK_S = ['fade', 'blur', 'double', 'leak'];
function trPicker(st, opt, r) {
  const only = opt.trans === 'cut' ? 'cut' : opt.trSel && opt.trSel !== 'mix' ? 'own' : '', soft = st.pace > 1.4, q = soft ? QUICK_S : QUICK_F;
  const extra = only ? [] : shuffle((soft ? SOFT_X : FAST_X).filter(x => !st.trans.some(t => t[0] === x)), r).slice(0, 3), recent = []; let cuts = 0;
  return {
    pick(drop, sub) {
      if (only === 'cut') return 'cut';
      if (only) return sub ? 'cut' : drop ? st.drop[Math.floor(r() * st.drop.length)] : pickW(r, st.trans);   // 自己選了某個轉場：照選的
      let ty = 'cut';
      if (sub) { if (cuts < 2 && r() < .5) return 'cut'; for (let n = 0; n < 6; n++) { ty = q[Math.floor(r() * q.length)]; if (!recent.includes(ty)) break; } return ty; }
      for (let n = 0; n < 8; n++) { ty = drop ? st.drop[Math.floor(r() * st.drop.length)] : extra.length && r() < .28 ? extra[Math.floor(r() * extra.length)] : pickW(r, st.trans); if (ty === 'cut' ? cuts < 2 : !recent.includes(ty)) break; }
      return ty;
    },
    note(ty) { if (ty === 'cut') cuts++; else { cuts = 0; recent.push(ty); if (recent.length > 2) recent.shift(); } },
  };
}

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
function takeSegment(it, len, used, r, nz = .04) {
  const u = used.get(it.id) || []; used.set(it.id, u);
  if (it.dur <= len + 0.05) { u.push([0, it.dur]); return 0; }
  const S = it.samples || [], step = Math.max(0.1, (it.dur - len) / 80), m0 = Math.min(0.25, (it.dur - len) / 4);
  let best = Math.max(0, (it.dur - len) / 2), bv = -1e9;
  for (let a = m0; a <= it.dur - len - m0 + 1e-6; a += step) {
    let s = 0, n = 0; for (const x of S) if (x.t >= a - 0.15 && x.t <= a + len + 0.15) { s += x.s; n++; }
    let v = n ? s / n : 0.3;
    for (const [p, q] of u) { const ov = Math.min(q, a + len) - Math.max(p, a); if (ov > 0) v -= 0.5 + 1.2 * ov / len; else if (Math.min(Math.abs(a - q), Math.abs(p - a - len)) < 0.5) v -= 0.1; }
    if ((it.scenes || []).some(c => c > a + 0.1 && c < a + len - 0.1)) v -= 0.35;   // 中間有別的剪接點
    v += r() * nz; if (v > bv) { bv = v; best = a; }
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
  L.pan = [(r() - .5) * .5, (r() - .5) * .5];
  if (it.type === 'video') { setVideo(L, st, used, r); const m = Math.floor(r() * 4); L.z = m === 0 ? [1, 1 + z * .6] : m === 1 ? [1 + z * .6, 1] : m === 2 ? [1.12, 1.12] : [1.03, 1.03 + z * .25]; if (m === 2) L.pan = [(r() < .5 ? -1 : 1) * .9, (r() - .5) * .3]; } L.flip = r() < .5 ? 1 : -1;
  const keep = keepOf(it, ar);
  L.fit = opt.fit === 'fill' ? 'cover' : opt.fit === 'full' ? (keep > .97 ? 'cover' : 'blur') : keep >= .6 ? 'cover' : (it.type === 'photo' && len > 1.3 && n % 2 === 0 && r() < .5 ? 'pan' : 'blur');
  return L;
}

function repeatPlan(A, items, opt) {
  const st = effStyle(opt), r = rng(opt.seed || 1), ar = opt.W / opt.H;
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
  const used = new Map(), seen = new Map(), shots = [], TP = trPicker(st, opt, r); let lastIds = [];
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
      let ty = TP.pick(drop, false);
      if (Math.min(len, prevLen) < 0.34 && !['flash', 'glitch', 'shake'].includes(ty)) ty = 'cut'; TP.note(ty);
      const d = ty === 'cut' ? 0 : Math.min(st.td * (drop ? 1.25 : 1) * (e > .75 ? .85 : 1.1), Math.min(len, prevLen) * .6);
      const s = r() < .5 ? 1 : -1; tr = { type: ty, d, dir: r() < (ar < 1 ? .5 : .75) ? [s, 0] : [0, s], rnd: r() };
    }
    shots.push({ t0, t1, layers, tr, drop });
  });
  // 「一定要用」的萬一沒排到，換掉一格分數最低、不是必用的
  for (const it of ok.filter(x => x.must && !shots.some(s => s.layers.some(l => l.id === x.id)))) {
    const c = shots.filter(s => s.layers.length === 1 && !s.layers[0].it.must).sort((a, b) => a.layers[0].it.score - b.layers[0].it.score)[0]; if (!c) break;
    c.layers = [makeLayer(it, c.t1 - c.t0, 0, st, opt, used, r)];
  }
  const usedIds = new Set(shots.flatMap(s => s.layers.map(l => l.id)));
  return { shots, unused: ok.filter(x => !usedIds.has(x.id)).map(x => x.id), natural, passes: pass, dur: A.dur, blocks: shots.map((s, i) => ({ t0: s.t0, t1: s.t1, ids: s.layers.map(l => l.id), shot: i })) };
}
/** 把總長 D 分給每一塊：照比重分，每塊有最短、最長限制 */
function share(D, w, mn, mx) {
  const n = w.length, len = k => w.map((x, i) => clamp(x * k, mn[i], mx[i])), sum = a => a.reduce((x, y) => x + y, 0);
  let lo = 0, hi = 1; while (sum(len(hi)) < D && hi < 1e6) hi *= 2; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (sum(len(m)) < D) lo = m; else hi = m; }
  const r = len(hi), d = D - sum(r); return r.map(x => x + d / n);
}
/** 邊界對到拍子上 */
function snap(A, lens, D) {
  const g = []; A.beats.forEach((b, i) => { g.push([b.t, b.p === 0 ? .14 : b.p === 2 ? .06 : 0]); const n = A.beats[i + 1]; if (n && n.t - b.t > .55) g.push([(b.t + n.t) / 2, -.08]); }); for (const d of A.drops) g.push([d, .3]);
  const out = []; let want = 0, prev = 0; const tail = lens.map((_, i) => (lens.length - 1 - i) * MIN);
  for (let i = 0; i < lens.length - 1; i++) {
    want += lens[i]; const tol = Math.min(.9, .48 * Math.min(lens[i], lens[i + 1])); let best = clamp(want, prev + MIN, D - tail[i]), bv = 1e9;
    for (const [t, bonus] of g) { if (t < prev + Math.max(MIN, lens[i] * .68) || t > Math.min(D - tail[i], want + lens[i + 1] * .32) || Math.abs(t - want) > tol) continue; const v = Math.abs(t - want) - bonus * Math.min(1, tol); if (v < bv) { bv = v; best = t; } }
    out.push(best); prev = best;
  }
  return out;
}
/** 太長的一塊照拍子切開（同一個素材往下走，不重播） */
function splitBlock(A, t0, t1, target) {
  if (t1 - t0 < target * 1.6) return [[t0, t1]]; const cuts = [t0];
  for (const b of A.beats) { const last = cuts[cuts.length - 1]; if (b.t <= t0 + .2 || b.t >= t1 - Math.min(.8, target * .6)) continue; const d = b.t - last; if (d >= target * (b.p === 0 || A.drops.some(x => Math.abs(x - b.t) < .06) ? .75 : 1)) cuts.push(b.t); }
  return cuts.map((c, i) => [c, cuts[i + 1] ?? t1]);
}
function sorted(ok, opt, r) {
  let pool = ok.filter(x => x.must || !opt.autoPick || !x.weak); if (!pool.length) pool = ok.slice(); const ord = opt.order || 'auto';
  if (ord === 'time' || (ord === 'auto' && (opt.seed || 1) === 1)) pool.sort((a, b) => a.date - b.date || a.idx - b.idx); else pool.sort((a, b) => a.idx - b.idx);
  return ord === 'mix' || (ord === 'auto' && (opt.seed || 1) !== 1) ? shuffle(pool, r) : pool;
}
/** 主程式：每個素材只出現一次，全部的秒數分配到整首音樂 */
export function makePlan(A, items, opt) {
  if (opt.repeat && !opt.blocks) return repeatPlan(A, items, { ...opt, order: opt.order === 'auto' || !opt.order ? ((opt.seed || 1) === 1 ? 'time' : 'mix') : opt.order });
  const st = effStyle(opt), r = rng(opt.seed || 1), ar = opt.W / opt.H, D = A.dur, ok = items.filter(x => x.ready && !x.bad); if (!ok.length) return null;
  const by = new Map(ok.map(x => [x.id, x])), PH = { slow: 3.2, fast: 1.5 }[opt.pace] || 2.3; let blocks = [], edges;
  if (opt.blocks) { // 使用者自己排過的
    for (const b of opt.blocks) { const its = b.ids.map(i => by.get(i)).filter(Boolean); if (!its.length) continue; if (its.length > 1 && !its.every(x => gridable(x, ar))) its.forEach(x => blocks.push({ its: [x], len: b.len / its.length })); else blocks.push({ its, len: b.len }); }
    if (!blocks.length) return makePlan(A, items, { ...opt, blocks: null });
    const cap = Math.max(1, Math.floor(D / MIN)); blocks = blocks.slice(0, cap); const lens = share(D, blocks.map(b => b.len), blocks.map(() => Math.min(MIN, D / blocks.length)), blocks.map(() => Infinity)); let t = 0; edges = lens.slice(0, -1).map(l => t += l);
  } else {
    let list = sorted(ok, opt, r); const minL = Math.max(MIN, Math.min(.5, A.per * .95)), cap = Math.max(1, Math.floor(D / minL));
    if (list.length > cap) { const n = list.filter(x => gridable(x, ar)).length, room = opt.grid === false ? cap : cap + Math.min(Math.floor(n * .5), cap); if (list.length > room) { const keep = new Set(list.slice().sort((a, b) => (b.must ? 99 : 0) + (b.score || 0) - (a.must ? 99 : 0) - (a.score || 0)).slice(0, room)); list = list.filter(x => keep.has(x)); } }
    const crowd = D / list.length < Math.max(.9, A.per * 1.6);
    for (let i = 0; i < list.length;) { const n = ar > 1.2 ? 3 : r() < .4 ? 3 : 2, part = list.slice(i, i + n), g = opt.grid !== false && blocks.length && part.length === n && part.every(x => gridable(x, ar)) && (crowd || r() < st.grid) && D / list.length * n > .7 ? n : 1; blocks.push({ its: list.slice(i, i + g) }); i += g; }
    while (blocks.length > cap) { let k = -1; blocks.forEach((b, i) => { if (!b.its.some(x => x.must) && (k < 0 || (b.its[0].score || 0) < (blocks[k].its[0].score || 0))) k = i; }); blocks.splice(k < 0 ? blocks.length - 1 : k, 1); }
    const vid = b => b.its[0].type === 'video', jit = (opt.seed || 1) === 1 ? () => 1 : () => .5 + 1.1 * r(), w = blocks.map(b => (vid(b) ? Math.max(.6, b.its[0].dur) : PH * (b.its.length > 1 ? 1.35 : 1)) * jit()), lim = Math.min(Math.max(minL, Math.min(1, D / blocks.length * .55)), D / blocks.length), mn = blocks.map(b => Math.min(D / blocks.length, vid(b) ? Math.min(lim * 1.4, b.its[0].dur * 2) : lim)), sum = a => a.reduce((x, y) => x + y, 0);
    let mx = blocks.map(b => vid(b) ? b.its[0].dur : PH * 2.6); if (sum(mx) < D) mx = blocks.map(b => vid(b) ? b.its[0].dur / .5 : PH * 4); if (sum(mx) < D) mx = blocks.map(b => vid(b) ? b.its[0].dur / .5 : Infinity); if (sum(mx) < D) mx = blocks.map(() => Infinity);
    edges = snap(A, share(D, w, mn, mx.map((m, i) => Math.max(m, mn[i]))), D);
  }
  const shots = [], out = [], soft = st.pace > 1.5, re = (opt.seed || 1) !== 1, TP = trPicker(st, opt, r); let shortV = 0;
  blocks.forEach((b, bi) => {
    const t0 = bi ? edges[bi - 1] : 0, t1 = bi < blocks.length - 1 ? edges[bi] : D, len = t1 - t0, it = b.its[0], isV = it.type === 'video', from = shots.length;
    const target = clamp(({ slow: 1.6, fast: .62 }[opt.pace] || 1) * st.pace * 2 * (re ? .65 + .75 * r() : 1), 1.1, 5), many = b.its.length === 1 && (isV ? it.dur > len * 1.05 && (!soft || len > 8) : len > 6);
    const parts = many ? splitBlock(A, t0, t1, isV ? target : Math.max(target, 3.5)) : [[t0, t1]];
    parts.forEach(([a, z], k) => {
      const pl = z - a, drop = a > 0 && A.drops.some(d => Math.abs(d - a) < .08), layers = b.its.map(x => makeLayer(x, pl, k, { ...st, ramp: 0 }, opt, new Map(), r)), L = layers[0];
      if (isV) {
        L.speed = 1; L.hold = 0; L.ramp = false; const ws = it.dur * (a - t0) / len, we = it.dur * (z - t0) / len, room = we - ws; // 這一小段在影片裡能用的範圍（照順序、不重疊）
        if (it.dur >= len) { const ramp = pl > .7 && r() < st.ramp && room > pl * 1.2, need = srcLen(pl, ramp); L.ramp = ramp && need <= room; const nd = L.ramp ? need : pl; L.in = ws + takeSegment({ ...it, dur: Math.max(nd, room), samples: (it.samples || []).map(s => ({ t: s.t - ws, s: s.s })), scenes: (it.scenes || []).map(c => c - ws) }, nd, new Map(), r, re ? .35 : .04); }
        else { L.speed = clamp(it.dur / (len + .05), .4, 1); L.in = ws * 1; if (it.dur / len < .4) { L.hold = 1; shortV++; } L.z = [1, 1.02 + Math.min(.12, len * .012)]; }
        if (parts.length > 1 && k % 2) L.z = [1.1, 1.1 + (L.z[1] - 1)];
      } else if (parts.length > 1) { const zz = [1.02, 1.28, 1.12][k % 3]; L.z = k % 2 ? [zz + .08, zz] : [zz, zz + .08]; L.pan = [(r() - .5) * 1.4, (r() - .5) * 1.4]; }
      if (layers.length > 1) layers.forEach((y, c) => { y.fit = 'cover'; y.cell = ar < 1 ? [0, c / layers.length, 1, 1 / layers.length] : [c / layers.length, 0, 1 / layers.length, 1]; y.delay = bi ? Math.min(.16, pl * .16) * c : 0; y.side = c % 2 ? 1 : -1; });
      else if (st.frame && (st.frame === 3 || (!isV && (st.frame === 2 || bi % 3 !== 2)))) { L.frame = st.frame; L.rot = (r() - .5) * .12; }
      let tr = { type: 'cut', d: 0, dir: [1, 0], rnd: 0 };
      if (shots.length) {   // k > 0：同一支影片切下一小段，偶爾加短轉場
        const pv = shots[shots.length - 1], pLen = pv.t1 - pv.t0, e = energyAt(A, a + .2); let ty = TP.pick(drop, k > 0);
        if (Math.min(pl, pLen) < .34 && !['flash', 'glitch', 'shake'].includes(ty)) ty = 'cut'; TP.note(ty);
        const d = ty === 'cut' ? 0 : Math.min(st.td * (drop ? 1.25 : 1) * (e > .75 ? .85 : 1.1) * (k ? .7 : 1), Math.min(pl, pLen) * .6), s = r() < .5 ? 1 : -1; tr = { type: ty, d, dir: r() < (ar < 1 ? .5 : .75) ? [s, 0] : [0, s], rnd: r() };
      }
      shots.push({ t0: a, t1: z, layers, tr, drop });
    });
    out.push({ t0, t1, ids: b.its.map(x => x.id), shot: from });
  });
  const used = new Set(out.flatMap(b => b.ids)); return { shots, blocks: out, unused: ok.filter(x => !used.has(x.id)).map(x => x.id), natural: shots.length, passes: 1, dur: D, shortV, longest: Math.max(...out.map(b => b.t1 - b.t0)) };
}
