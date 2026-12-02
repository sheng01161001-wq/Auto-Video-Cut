// 找副歌：有歌詞就找「重複出現的那幾句」；沒有就看旋律重複（色度）＋音量＋重拍
const N = 4096, SR = 44100, HOP = 4410, SEG = 5;   // 0.1 秒算一次，5 次合成 0.5 秒一格
const COS = new Float32Array(N / 2), SIN = new Float32Array(N / 2), WIN = new Float32Array(N), PC = new Int8Array(N / 2).fill(-1);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
for (let k = 8; k < N / 2; k++) { const f = k * SR / N; if (f > 5000) break; PC[k] = ((Math.round(12 * Math.log2(f / 440)) + 69) % 12 + 12) % 12; }
function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) {
    const h = len >> 1, st = N / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
      const c = COS[k * st], s = -SIN[k * st], u = i + k, v = u + h, xr = re[v] * c - im[v] * s, xi = re[v] * s + im[v] * c;
      re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
    }
  }
}
/** 每 0.5 秒一組 12 個音名的強度（減掉平均再正規化，比的是旋律和和弦，不是大小聲） */
export async function chroma(y, onP) {
  const F = Math.floor((y.length - N) / HOP) + 1; if (F < 40) return null;
  const n = Math.ceil(F / SEG), C = new Float32Array(n * 12), re = new Float32Array(N), im = new Float32Array(N);
  for (let f = 0; f < F; f++) {
    const c = f * HOP; for (let i = 0; i < N; i++) re[i] = y[c + i] * WIN[i]; im.fill(0); fft(re, im);
    const s = Math.floor(f / SEG) * 12; for (let k = 8; k < N / 2 && PC[k] >= 0; k++) C[s + PC[k]] += Math.sqrt(re[k] * re[k] + im[k] * im[k]);
    if (f % 300 === 0) { onP?.(f / F); await new Promise(r => setTimeout(r)); }
  }
  for (let i = 0; i < n; i++) {
    let m = 0; for (let k = 0; k < 12; k++) { C[i * 12 + k] = Math.log(1 + C[i * 12 + k]); m += C[i * 12 + k]; } m /= 12;
    let q = 0; for (let k = 0; k < 12; k++) { C[i * 12 + k] -= m; q += C[i * 12 + k] ** 2; } q = Math.sqrt(q) || 1; for (let k = 0; k < 12; k++) C[i * 12 + k] /= q;
  }
  return { C, n, dt: SEG * HOP / SR };
}

export const normLine = s => (s || '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const meanE = (A, a, b) => { const E = A.energy, i = Math.max(0, Math.round(a * 100)), j = Math.min(E.length, Math.round(b * 100)); let s = 0; for (let k = i; k < j; k++) s += E[k]; return j > i ? s / (j - i) : 0; };
const before = (A, t) => { let r = Math.max(0, t); for (const b of A.beats) { if (b.t <= t) r = b.t; else break; } return r; };
const after = (A, t) => { for (const b of A.beats) if (b.t >= t) return Math.min(A.dur, b.t); return Math.min(A.dur, t); };

/** 歌詞：連續好幾句都是「整首出現兩次以上」或標了 [副歌] 的，就是副歌 */
function byLyrics(A, cues, marks) {
  const cs = cues.filter(c => normLine(c.text).length >= 2).slice().sort((a, b) => a.s - b.s); if (cs.length < 4) return null;
  // 聽歌辨識會聽錯幾個字：兩句有六成以上的字組一樣就算同一句
  const bg = cs.map(c => { const k = normLine(c.text), o = new Set(); for (let i = 0; i < k.length - 1; i++) o.add(k.slice(i, i + 2)); if (k.length === 1) o.add(k); return o; });
  const sim = (i, j) => { const a = bg[i], b = bg[j]; let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)); };
  const twin = cs.map((_, i) => cs.map((_, j) => j).filter(j => j !== i && Math.abs(cs[j].s - cs[i].s) > 8 && sim(i, j) >= .6));
  const flag = cs.map((c, i) => marks.has(normLine(c.text)) || twin[i].length > 0);
  for (let i = 1; i < cs.length - 1; i++) if (!flag[i] && flag[i - 1] && flag[i + 1] && cs[i + 1].s - cs[i - 1].e < 9) flag[i] = 2;   // 中間夾一句沒對到的，也算進去
  const runs = []; let cur = null;
  cs.forEach((c, i) => { if (flag[i] && cur && c.s - cs[cur[cur.length - 1]].e < 4.5) cur.push(i); else if (flag[i]) runs.push(cur = [i]); else cur = null; });
  const span = r => cs[r[r.length - 1]].e - cs[r[0]].s, ok = runs.filter(r => r.filter(i => flag[i] !== 2).length >= 2 && span(r) >= 8 && span(r) <= 70); if (!ok.length) return null;
  let best = null, bs = -1e9;
  for (const r0 of ok) {
    const k = new Set(r0.flatMap(i => [i, ...twin[i]])), rep = ok.filter(o => o.filter(i => k.has(i)).length >= o.length / 2).length, r = r0.map(i => cs[i]), marked = r.some(c => marks.has(normLine(c.text)));
    if (rep < 2 && !marked) continue; const d = r[r.length - 1].e - r[0].s, s = rep + meanE(A, r[0].s, r[r.length - 1].e) * 1.5 + (marked ? 2 : 0) - Math.abs(d - 25) / 40;
    if (s > bs) { bs = s; best = r; }
  }
  if (!best) return null;
  let last = best.length - 1; while (last > 1 && best[last].e - best[0].s > 55) last--;
  const a = before(A, best[0].s - .3), b = after(A, best[last].e + .45); return { a, b: Math.max(b, Math.min(A.dur, a + 8)), how: marks.size && best.some(c => marks.has(normLine(c.text))) ? '歌詞標的副歌' : '歌詞重複的段落' };
}

/** 沒歌詞：旋律重複最多、又最大聲的那一段（從小節開頭算） */
function byAudio(A, Ch) {
  const D = A.dur, bar = A.per * 4; let nb = 8; if (nb * bar < 14) nb = 16; if (nb * bar > 40) nb = 4; const Lc = Math.min(nb * bar, D * .45);
  let R = null;
  if (Ch) {
    const { C, n, dt } = Ch, Lw = Math.round(8 / dt), minLag = Math.round(Math.max(8, Lc * .6) / dt), d = new Float32Array(n + 1); R = new Float32Array(n).fill(-1);
    for (let lag = minLag; lag < n - Lw; lag++) {
      d[0] = 0; for (let i = 0; i < n - lag; i++) { let s = 0; const p = i * 12, q = (i + lag) * 12; for (let k = 0; k < 12; k++) s += C[p + k] * C[q + k]; d[i + 1] = d[i] + s; }
      for (let i = 0; i + Lw <= n - lag; i++) { const w = (d[i + Lw] - d[i]) / Lw; if (w > R[i]) R[i] = w; if (w > R[i + lag]) R[i + lag] = w; }
    }
  }
  const cand = A.beats.filter(b => b.p === 0 && b.t >= 4 && b.t + Lc <= D - 1).map(b => b.t); if (!cand.length) return null;
  const rows = cand.map(t => {
    let rep = 0; if (R) { const dt = Ch.dt, i = Math.round(t / dt), j = Math.max(i + 1, Math.round((t + Lc - 8) / dt)); let n = 0; for (let k = i; k < Math.min(j, R.length); k++) { rep += R[k]; n++; } rep = n ? rep / n : 0; }
    return { t, rep, e: meanE(A, t, t + Lc), rise: meanE(A, t, t + 3) - meanE(A, t - 3, t), drop: A.drops.some(x => Math.abs(x - t) < A.per * 1.5) };
  });
  const mm = k => { let lo = 1e9, hi = -1e9; for (const r of rows) { lo = Math.min(lo, r[k]); hi = Math.max(hi, r[k]); } return v => hi - lo > 1e-6 ? (v - lo) / (hi - lo) : .5; }, nr = mm('rep'), ne = mm('e');
  let best = rows[0], bs = -1e9;   // 開頭前奏、最後尾奏比較不像副歌
  for (const r of rows) { const s = (R ? .45 : 0) * nr(r.rep) + .4 * ne(r.e) + .15 * Math.min(1, Math.max(0, r.rise * 4)) + (r.drop ? .1 : 0) - (r.t < D * .12 ? .15 : 0) - (r.t + Lc > D * .86 ? .15 : 0); if (s > bs) { bs = s; best = r; } }
  return { a: best.t, b: Math.min(D, best.t + Lc), how: R ? '旋律重複＋音量' : '音量最大' };
}

/** 回傳 {a, b, how}；歌太短（不到 40 秒）回傳 null＝用整首 */
export function findChorus(A, Ch, cues = [], marks = new Set()) {
  if (!A || A.dur < 40) return null;
  const r = byLyrics(A, cues, marks) || byAudio(A, Ch); if (!r) return null;
  if (r.how.startsWith('旋律') || r.how.startsWith('音量')) for (const c of cues) {   // 不要從一句歌詞的中間開始或結束
    if (c.s < r.a - .2 && c.e > r.a + .3 && r.a - c.s < 6) r.a = before(A, c.s - .25);
    if (c.s < r.b - .3 && c.e > r.b + .2 && c.e - r.b < 6) r.b = after(A, c.e + .3);
  }
  r.a = Math.max(0, r.a); r.b = Math.min(A.dur, r.b); return r.b - r.a >= 6 ? r : null;
}
