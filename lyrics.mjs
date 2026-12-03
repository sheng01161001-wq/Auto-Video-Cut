// 歌詞：讀檔（txt／lrc／srt）、聽歌對時間、逐字時間
import * as AL from './align.mjs?v=2.3';
export const { parseLyrics, makeSrt } = AL;
let tabs;
export const tables = () => tabs ||= Promise.all(['lib/zhconv.json', 'lib/pinyin.json'].map(p => fetch(new URL(p, import.meta.url)).then(r => { if (!r.ok) throw new Error('歌詞字庫下載失敗，請檢查網路再試'); return r.json(); }))).then(([a, b]) => AL.setTables(a, b)).catch(e => { tabs = null; throw e; });
export class Stop extends Error { }

/** 文字檔解碼：UTF-8 不行就用 Big5 */
export async function readText(f) { const b = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { const u = new Uint8Array(b); return new TextDecoder(u[0] === 0xFF && u[1] === 0xFE ? 'utf-16le' : 'big5').decode(b); } }
export function parseLrc(t) {
  const rows = []; let off = 0; const m0 = t.match(/\[offset:\s*([+-]?\d+)\]/i); if (m0) off = -m0[1] / 1000;
  for (const l of t.replace(/\r/g, '').split('\n')) { const tag = [...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)]; if (!tag.length) continue; const text = l.replace(/\[[^\]]*\]/g, '').replace(/<\d+:[\d.]+>/g, '').replace(/\s+/g, ' ').trim(); for (const m of tag) rows.push({ s: Math.max(0, m[1] * 60 + +m[2].replace(':', '.') + off), text }); }
  rows.sort((a, b) => a.s - b.s); return rows.map((r, i) => ({ s: r.s, e: Math.max(r.s + .4, Math.min(rows[i + 1] ? rows[i + 1].s - .03 : r.s + 5, r.s + 9)), text: r.text })).filter(r => r.text && !/^(作詞|作曲|編曲|詞|曲)\s*[:：]/.test(r.text));
}
export const isLrc = t => /\[\d+:\d+(?:[.:]\d+)?\]/.test(t);
export const isSrt = t => /\d+:\d+:\d+[,.]\d+\s*-->/.test(t);
export function fromFile(t) { const c = isSrt(t) ? AL.parseSrt(t) : parseLrc(t); return c.map(q => ({ s: q.s, e: q.e, text: q.text, ratio: 1 })); }

/** 逐字時間：tk 是每個比對單位（中文一字、英文一個單字）的起訖，攤到每個字上 */
function charTimes(c) {
  const ch = [...c.text], units = c.text.match(/[㐀-鿿]|[A-Za-z0-9']+|[^\s]/g)?.filter(u => AL.bare(u)) || []; if (!c.tk || c.tk.length !== units.length) return undefined;
  const st = c.tk.map(v => v ? v[0] : null); st[0] ??= c.s; let last = st.length - 1; const endT = Math.max(c.e - .15, c.s + .1); if (st[last] == null) st[last] = Math.max(st[0], endT - (endT - c.s) / st.length);
  for (let i = 0; i < st.length;) { if (st[i] != null) { i++; continue; } let k = i; while (st[k] == null) k++; for (let q = i; q < k; q++) st[q] = st[i - 1] + (st[k] - st[i - 1]) * (q - i + 1) / (k - i + 1); i = k; }
  for (let i = 1; i < st.length; i++) st[i] = Math.max(st[i], st[i - 1] + .02);
  const out = new Array(ch.length).fill(null); let p = 0;
  units.forEach((u, n) => { const uc = [...u]; while (p < ch.length && ch[p] !== uc[0]) p++; const nx = st[n + 1] ?? Math.max(st[n] + .25, Math.min(c.e, st[n] + .7)); uc.forEach((_, j) => { if (p + j < ch.length) out[p + j] = st[n] + (nx - st[n]) * .9 * j / uc.length; }); p += uc.length; });
  let prev = c.s; for (let i = 0; i < out.length; i++) { if (out[i] == null) out[i] = prev; prev = out[i]; } return out;
}
const cap = c => Math.min(c.e, c.s + Math.max(2, (c.text.match(/[㐀-鿿]|[A-Za-z0-9']+/g)?.length || 1) * .6 + 1.2));   // 長音、和聲不要讓字幕停太久
export const finish = cues => cues.filter(c => c.text).map(c => ({ s: c.s, e: cap(c), text: c.text, ratio: c.ratio ?? 1, ct: charTimes(c) }));

/** 沒有聽歌：照字數平均分到整首（前後留一點） */
export function spread(lines, dur) { const a = Math.min(8, dur * .06), b = dur - Math.min(6, dur * .05), n = lines.map(l => AL.bare(l).length + 3), sum = n.reduce((x, y) => x + y, 0); let t = a; return lines.map((text, i) => { const d = (b - a) * n[i] / sum, c = { s: t, e: t + d * .92, text, ratio: .2 }; t += d; return c; }); }

/** 聽歌對時間。y16：16k 單聲道；lines：正確歌詞（可空）；cb：{prog(txt,p), alive(), note(txt), stopped()} */
export async function listen(y16, lines, lang, lite, cb) {
  await tables(); let w, seq = 0; const jobs = new Map(), dur = y16.length / 16000, check = () => { if (cb.stopped()) throw new Stop('停止'); };
  const kill = e => { w?.terminate(); for (const j of jobs.values()) j.no(e); jobs.clear(); };
  cb.onKill?.(() => kill(new Stop('停止')));
  try {
    let again = 0; const send = j => { const c = j.y.slice(); w.postMessage({ id: j.id, y: c, lang, lite, lv: lite ? cb.lv || 0 : 0, again, nogpu: false, ...j.o }, [c.buffer]); };
    const boot = () => {
      w = new Worker(new URL('./asr.worker.mjs?v=2.3', import.meta.url), { type: 'module' });
      w.onerror = e => kill(new Error('語音辨識開不起來，請確認網路正常再試一次' + (e.message ? `（${e.message}）` : '')));
      w.onmessage = ({ data: d }) => {
        if (d.load != null) cb.prog(`${d.dl ? '下載語音辨識檔（只有第一次）' : d.load >= d.size ? '啟動語音辨識，約一分鐘 ' : '載入語音辨識檔 '}${(d.load / 1e6).toFixed(0)}／${(d.size / 1e6).toFixed(0)} MB`, d.size ? Math.min(1, d.load / d.size) * .3 : 0);
        else if (d.slow) cb.note('這台裝置沒有可用的顯示卡加速，聽歌會比較慢'); else if (d.alive) cb.alive(); else if (d.asr != null) cb.prog('正在聽歌', .3 + .4 * d.asr);
        else if (d.id && d.again) {   // 手機第一次剛下載完：換一個乾淨的背景程式再載入，不然記憶體會被撐爆、網頁被關掉
          const j = jobs.get(d.id); w.terminate(); again = 1; cb.prog('語音辨識檔下載好了，重新啟動中…', .3);
          setTimeout(() => { if (!jobs.has(d.id)) return; try { boot(); send(j); } catch (e) { jobs.delete(d.id); j.no(e); } }, 1500);
        }
        else if (d.id) { const j = jobs.get(d.id); jobs.delete(d.id); d.error ? j?.no(new Error(d.error)) : j?.ok(d.heard); }
      };
    };
    boot();
    const ask = (y, o) => { check(); return new Promise((ok, no) => { const j = { id: ++seq, ok, no, y, o }; jobs.set(j.id, j); send(j); }); };
    let heard = []; cb.prog('準備語音辨識', 0);
    if (!lite) heard = await ask(y16, { long: true });
    else for (let at = 0, n = y16.length; at < n - 1600;) { let end = Math.min(n, at + 28 * 16000); if (end < n) { let best = Infinity, bi = end; for (let p = at + 20 * 16000; p + 3200 <= end; p += 1600) { let s = 0; for (let i = p; i < p + 3200; i += 4) s += y16[i] * y16[i]; if (s < best) { best = s; bi = p + 1600; } } end = bi; } heard.push(...await ask(y16.subarray(at, end), { off: at / 16000 })); at = end; cb.prog('正在聽歌', .3 + .4 * at / n); }
    check(); let cues;
    if (lines.length) {
      const tk = lines.map(l => AL.tokens(l).length), score = r => r.reduce((s, q, i) => s + q.ratio * tk[i], 0); let rows = AL.align(heard, lines, dur), best = score(rows);
      for (let round = 0; round < 2; round++) { // 沒對到的地方再聽一次，有比較好才採用
        const wins = []; for (let i = 0; i < rows.length; i++) { if (rows[i].ratio >= .5) continue; let k = i; while (k + 1 < rows.length && rows[k + 1].ratio < .5) k++; const a = i ? rows[i - 1].e - .5 : 0, b = k + 1 < rows.length ? rows[k + 1].s + 2 : dur; for (let t = Math.max(0, a); t < b - 1; t += 22) wins.push(round ? [Math.max(0, t - 5), t + 24] : [t, t + 28]); i = k; }
        for (let q = 0; q < wins.length; q++) {
          check(); const [a, b0] = wins[q], b = Math.min(dur, b0); if (b - a < 2) continue; cb.prog(`補聽沒聽清楚的地方（第 ${round + 1} 輪）`, .7 + .14 * (round + q / wins.length)); const add = await ask(y16.subarray(Math.floor(a * 16000), Math.floor(b * 16000)), { off: a }); if (!add.length) continue;
          const f = add[0].s, l = add[add.length - 1].e, cands = [[a, b], [f, l]].map(([p, z]) => [...heard.filter(h => (h.s + h.e) / 2 < p), ...add, ...heard.filter(h => (h.s + h.e) / 2 > z)]);
          for (const c of cands) { c.sort((p, z) => p.s - z.s); const r = AL.align(c, lines, dur), s = score(r); if (s > best + 1) { best = s; heard = c; rows = r; } }
        }
        if (rows.filter(r => r.ratio < .5).length < 2) break;
      }
      cues = rows;
    } else cues = AL.heardToLines(heard, lang);
    for (const c of cues) { c.s = Math.max(0, c.s - .15); if (c.tk) c.tk = c.tk.map(v => v && [Math.max(0, v[0] - .15), v[1]]); }   // 辨識出來的時間普遍晚 0.15 秒
    return finish(cues);
  } finally { w?.terminate(); }
}
