// 讀照片／影片：尺寸、拍攝時間、清晰度、重點位置、影片精華
import { Input, ALL_FORMATS, BlobSource, CanvasSink, EncodedPacketSink } from './lib/mediabunny.min.mjs?v=2.3';

export const isAudio = f => /\.(mp3|wav|m4a|aac|flac|ogg|oga|opus|wma|aiff?)$/i.test(f.name) || /^audio\//.test(f.type);
export const isVideo = f => !isAudio(f) && (/^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|mkv|avi|mts|3gp|ts)$/i.test(f.name));
export const isPhoto = f => !isAudio(f) && !isVideo(f) && (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif|hei[cf])$/i.test(f.name));

const DATE = /((?:19|20)\d\d):([01]\d):([0-3]\d) ([0-2]\d):([0-5]\d):([0-5]\d)/g, toTime = a => +new Date(a[1], a[2] - 1, a[3], a[4], a[5], a[6]);
/** JPG 裡的拍攝時間（修改時間、拍攝時間都有時取最早的） */
async function exifDate(f) {
  try {
    const b = new DataView(await f.slice(0, 131072).arrayBuffer()); if (b.getUint16(0) !== 0xFFD8) return 0;
    let p = 2;
    while (p + 10 < b.byteLength) {
      const m = b.getUint16(p), len = b.getUint16(p + 2);
      if (m === 0xFFE1 && b.getUint32(p + 4) === 0x45786966) {
        const s = new TextDecoder('latin1').decode(new Uint8Array(b.buffer, p, Math.min(len + 2, b.byteLength - p)));
        const all = [...s.matchAll(DATE)].map(toTime).filter(x => x > 0);
        return all.length ? Math.min(...all) : 0;
      }
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
      p += 2 + len;
    }
  } catch { }
  return 0;
}
const ctx2d = (w, h) => { const c = new OffscreenCanvas(w, h); return c.getContext('2d', { willReadFrequently: true }); };
const gray = d => { const n = d.length / 4, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (d[i * 4] * .299 + d[i * 4 + 1] * .587 + d[i * 4 + 2] * .114) / 255; return o; };
/** 小圖統計：亮度、對比、清晰度、重點位置、指紋 */
function stats(src, sw, sh, w = 96) {
  const h = Math.max(24, Math.min(w * 2, Math.round(w * sh / sw))), x = ctx2d(w, h); x.drawImage(src, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, g = gray(d); let m = 0, m2 = 0; for (const v of g) { m += v; m2 += v * v; } m /= g.length; const con = Math.sqrt(Math.max(0, m2 / g.length - m * m));
  let lap = 0, fx = 0, fy = 0, fw = 0, col = 0;
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i, gx = g[k + 1] - g[k - 1], gy = g[k + w] - g[k - w], L = 4 * g[k] - g[k - 1] - g[k + 1] - g[k - w] - g[k + w]; lap += L * L;
    const r = d[k * 4], gg = d[k * 4 + 1], b = d[k * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); col += (mx - mn) / 255;
    const skin = r > 95 && gg > 40 && b > 20 && r > gg && r > b && mx - mn > 15 && r - gg > 15 && r - gg < 110 ? 1 : 0;
    const cx = i / w - .5, cy = j / h - .5, wt = (Math.hypot(gx, gy) + skin * .35) * Math.exp(-(cx * cx + cy * cy) * 4); fx += wt * i / w; fy += wt * j / h; fw += wt;
  }
  const n = (w - 2) * (h - 2), q = ctx2d(9, 8); q.drawImage(x.canvas, 0, 0, 9, 8); const dd = gray(q.getImageData(0, 0, 9, 8).data), hash = [];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) hash.push(dd[j * 9 + i] > dd[j * 9 + i + 1] ? 1 : 0);
  return { bri: m, con, sharp: Math.sqrt(lap / n) / (con + .04), col: col / n, focus: fw ? [fx / fw, fy / fw] : [.5, .5], hash };
}
function thumb(src, sw, sh) {
  const k = 200 / Math.min(sw, sh), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k)), c = document.createElement('canvas');
  c.width = Math.min(480, w); c.height = Math.min(480, h); c.getContext('2d').drawImage(src, (c.width - w) / 2, (c.height - h) / 2, w, h); return c;
}
export async function bitmap(file, maxEdge) {
  const b = await createImageBitmap(file), k = Math.min(1, maxEdge / Math.max(b.width, b.height)); if (k >= 1) return b;
  const s = await createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'high' }); b.close(); return s;
}
/** iPhone 的 HEIC：瀏覽器打不開時，用程式庫轉成 JPG（只在需要時才下載程式庫） */
let heicStuck = false;
async function heicToJpg(file) {
  if (heicStuck) throw new Error("卡住");
  const { heicTo } = await import('./lib/heic-to.mjs?v=2.3'); let tm;
  const b = await Promise.race([heicTo({ blob: file, type: 'bitmap' }), new Promise((_, no) => { tm = setTimeout(() => { heicStuck = true; no(new Error('太久')); }, 60000); })]).finally(() => clearTimeout(tm));
  try { const k = Math.min(1, 2400 / Math.max(b.width, b.height)), c = new OffscreenCanvas(Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k))), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); return await c.convertToBlob({ type: 'image/jpeg', quality: .93 }); }
  finally { b.close(); }
}
async function heicDate(f) {
  try {
    const s = new TextDecoder('latin1').decode(await f.arrayBuffer()), i = s.search(/Exif\0\0(?:II\*\0|MM\0\*)/); if (i < 0) return 0;
    const all = [...s.slice(i, i + 65536).matchAll(DATE)].map(toTime).filter(x => x > 0); return all.length ? Math.min(...all) : 0;
  } catch { return 0; }
}
async function loadPhoto(it, onP) {
  let b; const heic = it.heic || /\.hei[cf]$/i.test(it.file.name);
  try { b = await bitmap(it.file, 640); } catch {
    if (!heic) throw new Error('這張照片打不開'); onP?.('轉換 iPhone 照片…');
    try { it.img = await heicToJpg(it.file); } catch (e) { throw new Error(/import|fetch|module/i.test(e?.message || '') ? 'HEIC 轉換程式下載不到，請檢查網路、重新整理再試' : heicStuck ? 'HEIC 轉換卡住了，請重新整理網頁再試' : '這張 HEIC 照片轉不出來，檔案可能壞了'); }
    b = await bitmap(it.img, 640);
  }
  it.w = b.width; it.h = b.height; it.thumb = thumb(b, b.width, b.height); const s = stats(b, b.width, b.height, 256); b.close();
  Object.assign(it, { focus: s.focus, hash: s.hash, sharp: s.sharp, bri: s.bri, con: s.con, date: (heic ? await heicDate(it.file) : await exifDate(it.file)) || it.file.lastModified || 0 });
  if (s.bri < .1) it.why = '太暗'; else if (s.bri > .96) it.why = '太亮'; else if (s.con < .03) it.why = '沒有內容'; else if (s.sharp < .1) it.why = '模糊';
  it.weak = !!it.why; it.score = Math.min(1, s.sharp) * .6 + s.con + s.col * .5 - (it.weak ? 1 : 0);
}
export function openVideo(file) { return new Input({ formats: ALL_FORMATS, source: new BlobSource(file) }); }
const MOB = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
async function loadVideo(it, onP, alive) {
  const inp = openVideo(it.file); let iter;
  try {
    let tr; try { tr = await inp.getPrimaryVideoTrack(); } catch { throw new Error('這個影片格式讀不到，請轉成 MP4'); }
    if (!tr) throw new Error('這個檔案裡沒有畫面');
    if (!(await tr.canDecode())) throw new Error('這支影片的壓縮格式（' + (tr.codec || '不明') + '）這個瀏覽器解不開，請換 Chrome／Edge 並打開圖形加速，或轉成一般 MP4');
    it.w = tr.displayWidth; it.h = tr.displayHeight;
    it.t00 = Math.max(0, await tr.getFirstTimestamp()); it.dur = Math.max(.1, (await tr.computeDuration()) - it.t00);
    try { const m = await inp.getMetadataTags(); it.date = m?.date ? +new Date(m.date) : 0; } catch { }
    it.date = it.date || it.file.lastModified || 0;
    it.hasAudio = !!(await inp.getPrimaryAudioTrack().catch(() => null));
    const n = MOB ? Math.min(16, Math.max(4, Math.round(it.dur * 1.2))) : Math.min(60, Math.max(4, Math.round(it.dur * 3))), gap = it.dur / n; let ts = [], keyOnly = false;   // 手機看少一點，比較快
    for (let i = 0; i < n; i++) ts.push(it.t00 + Math.min(it.dur - .05, (i + .5) * gap));
    if (gap > (MOB ? .45 : 1.2)) { // 很長的影片（手機幾乎都）只看關鍵畫面，解碼快很多
      const ps = new EncodedPacketSink(tr), k = []; for (const t of ts) { const p = await ps.getKeyPacket(t); if (p && (!k.length || p.timestamp > k[k.length - 1])) k.push(p.timestamp); } if (k.length >= 3) { ts = k; keyOnly = true; }
    }
    const kk = (MOB ? 240 : 320) / Math.max(it.w, it.h), sink = new CanvasSink(tr, { width: Math.max(16, Math.round(it.w * kk)), height: Math.max(16, Math.round(it.h * kk)), fit: 'fill', poolSize: 2 });
    const S = []; let pg = null, i = 0, bestV = -1e9, fx = 0, fy = 0;
    iter = sink.canvasesAtTimestamps(ts);
    for await (const r of iter) {
      if (alive && !alive()) break;
      const t = ts[i++]; onP?.(i / ts.length); if (!r) continue;
      const c = r.canvas, s = stats(c, c.width, c.height), x = ctx2d(32, 32); x.drawImage(c, 0, 0, 32, 32); const g = gray(x.getImageData(0, 0, 32, 32).data);
      let mv = 0; if (pg) { for (let k = 0; k < 1024; k++) mv += Math.abs(g[k] - pg[k]); mv /= 1024; } const jump = !!pg && mv > .2 && gap < 1.2 && !keyOnly;   // 只看關鍵畫面時間隔不一，不判斷剪接點 pg = g;
      const q = Math.min(1, s.sharp) * .5 + s.con * .8 + s.col * .4 - (s.bri < .08 || s.bri > .97 ? 1 : 0);
      S.push({ t: t - it.t00, q, mv: jump ? 0 : mv, jump }); fx += s.focus[0]; fy += s.focus[1];
      if (q > bestV) { bestV = q; it.thumb = thumb(c, c.width, c.height); }
    }
    if (!S.length) throw new Error('這支影片一個畫面都解不出來');
    const mm = S.map(x => x.mv).sort((a, b) => a - b), m9 = mm[Math.floor(mm.length * .85)] || .01;
    for (const x of S) { const v = Math.min(1.6, x.mv / (m9 + .004)); x.s = x.q + .45 * (v < 1.2 ? v : 2.4 - v); if (x.t < .3 || x.t > it.dur - .3) x.s -= .15; }  // 有動作比較好，晃太大扣分
    it.samples = S.map(({ t, s }) => ({ t, s })); it.scenes = S.filter(x => x.jump).map(x => x.t - gap / 2); it.focus = [fx / S.length, fy / S.length];
    it.score = .4 + S.reduce((a, x) => a + x.s, 0) / S.length;
    if (it.dur < .5) { it.weak = true; it.why = '太短'; } else if (S.every(x => x.q < -.2)) { it.weak = true; it.why = '太暗'; }
  } finally { try { await iter?.return?.(); } catch { } inp.dispose?.(); }
}
/** 副檔名常常是錯的，看檔頭判斷是照片還是影片 */
async function sniff(f) {
  const b = new Uint8Array(await f.slice(0, 16).arrayBuffer()), s = String.fromCharCode(...b); f.head = s;
  if (f.size < 1500 && /^(<\?xml|<!doc|<html|\{)/i.test(s)) throw new Error('這個檔案是壞的（內容不是照片也不是影片），請重新下載');
  if ((b[0] === 0xFF && b[1] === 0xD8) || s.startsWith('PNG') || s.startsWith('GIF8') || (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') || /^ftyp(hei[cxms]|hev[cxms]|mif1|msf1|avif)/.test(s.slice(4))) return 'photo';
  if (s.slice(4, 8) === 'ftyp' || s.startsWith('Eß£')) return 'video';
  return '';
}
export async function loadItem(it, onP, alive) {
  let k; try { k = await sniff(it.file); } catch (e) { throw /壞/.test(e.message) ? e : new Error('這個檔案讀不到'); } if (k) it.type = k; it.heic = k === 'photo' && /^ftyp(hei|hev|mif|msf)/.test(it.file.head?.slice(4) || '');
  if (it.type === 'photo') await loadPhoto(it, onP); else await loadVideo(it, onP, alive); it.ready = true;
}
/** 找出重複的照片，只留最清楚的 */
export function markDup(items) {
  for (const a of items) if (a.why === '重複') { a.why = ''; a.weak = false; }
  const ph = items.filter(x => x.ready && x.type === 'photo' && x.hash && !x.weak).sort((a, b) => (b.must ? 9 : 0) + b.score - (a.must ? 9 : 0) - a.score), keep = [];
  for (const a of ph) {
    const same = keep.some(b => { if (Math.abs(a.w / a.h - b.w / b.h) > .05) return false; let d = 0; for (let i = 0; i < 64; i++) d += a.hash[i] ^ b.hash[i]; return d <= 5; });
    if (same) { a.why = '重複'; a.weak = true; } else keep.push(a);
  }
}

/** 供畫面用的素材來源：照片圖、影片逐格。預覽和出片共用 */
export class Sources {
  constructor(items, maxEdge) { this.items = new Map(items.map(x => [x.id, x])); this.max = maxEdge; this.ph = new Map(); this.vid = new Map(); this.st = new Map(); }
  async photo(id) {
    const c = this.ph.get(id); if (c) { this.ph.delete(id); this.ph.set(id, c); return c; }
    const it = this.items.get(id), p = bitmap(it.img || it.file, this.max); this.ph.set(id, p); p.catch(() => this.ph.delete(id));
    while (this.ph.size > 10) { const [k, v] = this.ph.entries().next().value; this.ph.delete(k); v.then(b => b.close(), () => { }); }
    return p;
  }
  _sink(id) {
    let s = this.vid.get(id); if (s) return s;
    s = (async () => {
      const it = this.items.get(id), inp = openVideo(it.file), tr = await inp.getPrimaryVideoTrack(), k = Math.min(1, this.max / Math.max(it.w, it.h));
      return { inp, sink: new CanvasSink(tr, { width: 2 * Math.round(it.w * k / 2), height: 2 * Math.round(it.h * k / 2), fit: 'fill', poolSize: 4 }) };
    })();
    this.vid.set(id, s); return s;
  }
  /** 某一格（uid）在影片第 t 秒的畫面；往前走用同一個串流，往回就重開 */
  async frame(uid, id, t) {
    if (this.dead) return null;
    const it = this.items.get(id), T = it.t00 + Math.max(0, Math.min(it.dur - .02, t)); let s = this.st.get(uid);
    if (s && s.cur && T < s.first - .05) { await this.close(uid); s = null; }
    if (s && s.cur && T < s.cur.timestamp - .2) { await this.close(uid); s = null; }
    if (!s) { const k = await this._sink(id); if (this.dead) return null; s = { it: k.sink.canvases(T), cur: null, nxt: null, end: false, id, rev: 0, first: T }; this.st.set(uid, s); }
    for (; ;) {
      if (s.nxt && (!s.cur || s.nxt.timestamp <= T + .002)) { s.cur = s.nxt; s.nxt = null; s.rev++; }
      if (s.nxt || s.end) break;
      const r = await s.it.next(); if (r.done) s.end = true; else s.nxt = r.value;
    }
    return s.cur ? { src: s.cur.canvas, rev: s.rev } : null;
  }
  async close(uid) { const s = this.st.get(uid); if (!s) return; this.st.delete(uid); try { await s.it.return(); } catch { } }
  async keepOnly(uids) {
    for (const u of [...this.st.keys()]) if (!uids.has(u)) await this.close(u);
    if (this.vid.size > 6) { const busy = new Set([...this.st.values()].map(s => s.id)); for (const [k, v] of [...this.vid]) { if (this.vid.size <= 6) break; if (!busy.has(k)) { this.vid.delete(k); v.then(x => x.inp.dispose?.(), () => { }); } } }
  }
  async dispose() {
    this.dead = true;
    for (const u of [...this.st.keys()]) await this.close(u);
    for (const v of this.vid.values()) v.then(x => x.inp.dispose?.(), () => { }); this.vid.clear();
    for (const b of this.ph.values()) b.then(x => x.close(), () => { }); this.ph.clear();
  }
}
