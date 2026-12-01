// 聽音樂：抓節拍、強拍、能量起伏、重拍點（副歌進來的地方）
export const HOP = 441, SR = 44100;          // 每 10 毫秒一格
const N = 1024;
const COS = new Float32Array(N / 2), SIN = new Float32Array(N / 2), WIN = new Float32Array(N);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
for (let i = 0; i < N; i++) WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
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
const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.floor(s.length * p)))] : 0; };
function smooth(a, w) { // 移動平均
  const n = a.length, o = new Float32Array(n), cs = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + a[i];
  for (let i = 0; i < n; i++) { const p = Math.max(0, i - w), q = Math.min(n, i + w + 1); o[i] = (cs[q] - cs[p]) / (q - p); }
  return o;
}
export async function analyze(y, onP) {
  const dur = y.length / SR, F = Math.max(4, Math.ceil(y.length / HOP));
  const on = new Float32Array(F), low = new Float32Array(F), rms = new Float32Array(F);
  const nb = 24, edges = [2]; for (let b = 1; b <= nb; b++) edges.push(Math.min(N / 2, Math.max(edges[b - 1] + 1, Math.round(2 * 1.25 ** b))));
  const prev = new Float32Array(nb), re = new Float32Array(N), im = new Float32Array(N);
  for (let f = 0; f < F; f++) {
    const c = f * HOP - N / 2; im.fill(0); let e = 0;
    for (let i = 0; i < N; i++) { const v = y[c + i] || 0; re[i] = v * WIN[i]; e += v * v; }
    rms[f] = Math.sqrt(e / N); fft(re, im);
    let fl = 0, lf = 0;
    for (let b = 0; b < nb; b++) {
      let s = 0; for (let k = edges[b]; k < edges[b + 1]; k++) s += re[k] * re[k] + im[k] * im[k];
      const v = Math.log(1 + 6 * Math.sqrt(s)), d = f ? Math.max(0, v - prev[b]) : 0; prev[b] = v; fl += d; if (b < 4) lf += d;
    }
    on[f] = fl; low[f] = lf;
    if (f % 1500 === 0) { onP?.(f / F); await new Promise(r => setTimeout(r)); }
  }
  const mean = smooth(on, 40); let sd = 0;
  for (let i = 0; i < F; i++) { on[i] = Math.max(0, on[i] - mean[i]); sd += on[i] * on[i]; }
  sd = Math.sqrt(sd / F) || 1; for (let i = 0; i < F; i++) on[i] = Math.min(6, on[i] / sd);
  const os = smooth(on, 1);
  // 速度：自相關 × 偏好 115 BPM
  const acf = lag => { let s = 0, n = 0; for (let i = lag; i < F; i++) { s += os[i] * os[i - lag]; n++; } return n ? s / n : 0; };
  let best = 52, bs = 1e-9;
  for (let lag = 28; lag <= 110 && lag < F / 2; lag++) {
    const bpm = 6000 / lag, pr = Math.exp(-0.5 * (Math.log2(bpm / 115) / 0.7) ** 2);
    const s = (acf(lag) + 0.5 * acf(2 * lag) + 0.25 * acf(4 * lag)) * pr; if (s > bs) { bs = s; best = lag; }
  }
  // 動態規劃追節拍
  const sc = new Float32Array(F), bk = new Int32Array(F).fill(-1);
  for (let i = 0; i < F; i++) {
    let m = 0, mj = -1;
    for (let j = Math.max(0, i - 2 * best); j <= i - (best >> 1); j++) { const v = sc[j] - 100 * Math.log((i - j) / best) ** 2; if (v > m) { m = v; mj = j; } }
    sc[i] = os[i] + m; bk[i] = mj;
  }
  let e = F - 1; for (let i = Math.max(0, F - best); i < F; i++) if (sc[i] > sc[e]) e = i;
  let bt = []; for (let i = e; i >= 0; i = bk[i]) bt.push(i); bt.reverse();
  bt = bt.map(i => { // 對到附近最強的起音
    let m = i; for (let k = Math.max(0, i - 3); k <= Math.min(F - 1, i + 3); k++) if (os[k] > os[m]) m = k; return m / 100;
  });
  const gaps = bt.slice(1).map((t, i) => t - bt[i]), per = gaps.length > 6 ? pct(gaps, .5) : best / 100;
  while (bt.length && bt[0] > per * 0.75) bt.unshift(bt[0] - per);
  while (bt.length && bt[0] < 0.02) bt.shift();
  if (!bt.length) for (let t = per; t < dur; t += per) bt.push(t);
  while (bt.length && bt[bt.length - 1] + per < dur - 0.1) bt.push(bt[bt.length - 1] + per);
  bt = bt.filter((t, i) => t < dur - 0.05 && (!i || t - bt[i - 1] > 0.12));
  const at = (a, t, w = 4) => { let m = 0; const c = Math.round(t * 100); for (let k = Math.max(0, c - w); k <= Math.min(F - 1, c + w); k++) m = Math.max(m, a[k]); return m; };
  // 第幾拍是強拍（低頻最重的那一拍）
  const ph = [0, 0, 0, 0], cnt = [0, 0, 0, 0]; bt.forEach((t, i) => { ph[i % 4] += at(low, t) + 0.3 * at(on, t); cnt[i % 4]++; });
  const p0 = [0, 1, 2, 3].sort((a, b) => ph[b] / (cnt[b] || 1) - ph[a] / (cnt[a] || 1))[0];
  // 能量 0～1（約 2 秒平滑）
  const rs = smooth(rms, 90), dn = smooth(on, 150), lo = pct(rs, 0.08), hi = pct(rs, 0.95), dlo = pct(dn, 0.1), dhi = pct(dn, 0.95);
  const energy = new Float32Array(F);
  for (let i = 0; i < F; i++) energy[i] = Math.min(1, Math.max(0, 0.65 * (rs[i] - lo) / (hi - lo + 1e-6) + 0.35 * (dn[i] - dlo) / (dhi - dlo + 1e-6)));
  // 重拍點：強拍前後各 2 秒的音量差
  const cs = new Float64Array(F + 1); for (let i = 0; i < F; i++) cs[i + 1] = cs[i] + rms[i];
  const avg = (a, b) => { a = Math.max(0, Math.round(a * 100)); b = Math.min(F, Math.round(b * 100)); return b > a ? (cs[b] - cs[a]) / (b - a) : 0; };
  const cand = []; bt.forEach((t, i) => { if (i % 4 === p0 && t > 1 && t < dur - 1.5) { const d = (avg(t, t + 2) - avg(t - 2, t)) / (hi + 1e-6); if (d > 0.14) cand.push({ t, d }); } });
  cand.sort((a, b) => b.d - a.d); const drops = [];
  for (const c of cand) if (drops.length < Math.max(2, dur / 18) && drops.every(x => Math.abs(x - c.t) > 5)) drops.push(c.t);
  const mxs = pct(bt.map(t => at(on, t)), 0.9) || 1;
  const beats = bt.map((t, i) => ({ t, s: Math.min(1, at(on, t) / mxs), p: ((i - p0) % 4 + 4) % 4 }));
  return { dur, bpm: 60 / per, per, beats, drops: drops.sort((a, b) => a - b), energy };
}
export const energyAt = (A, t) => A.energy[Math.min(A.energy.length - 1, Math.max(0, Math.round(t * 100)))] || 0;

/** 挑最熱鬧的一段（長度 len 秒），開頭對到強拍 */
export function hotSpan(A, len) {
  if (len >= A.dur - 0.5) return [0, A.dur];
  const st = A.beats.filter(b => b.p === 0 && b.t + len <= A.dur).map(b => b.t); if (!st.length) st.push(0);
  const cs = new Float64Array(A.energy.length + 1); for (let i = 0; i < A.energy.length; i++) cs[i + 1] = cs[i] + A.energy[i];
  let best = st[0], bv = -1;
  for (const t of st) {
    const a = Math.round(t * 100), b = Math.min(A.energy.length, Math.round((t + len) * 100));
    let v = (cs[b] - cs[a]) / Math.max(1, b - a); if (A.drops.some(d => d > t - 0.3 && d < t + len * 0.3)) v += 0.12;
    if (v > bv) { bv = v; best = t; }
  }
  return [best, best + len];
}
/** 只留一段，時間歸零 */
export function sliceAnalysis(A, a, b) {
  return { ...A, dur: b - a, beats: A.beats.filter(x => x.t > a + 0.05 && x.t < b - 0.05).map(x => ({ ...x, t: x.t - a })), drops: A.drops.filter(x => x > a + 0.3 && x < b - 0.5).map(x => x - a), energy: A.energy.slice(Math.round(a * 100), Math.round(b * 100) + 1) };
}
