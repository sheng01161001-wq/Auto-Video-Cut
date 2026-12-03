// CINORA（原「自動剪片」）：主流程與畫面
import { decode, toMono, toI16, to16k, wavBlob, master, SR } from './audio.mjs?v=2.7';
import { analyze, hotSpan, sliceAnalysis } from './beat.mjs?v=2.7';
import { isAudio, isVideo, isPhoto, loadItem, markDup, Sources, openVideo } from './media.mjs?v=2.7';
import { STYLES, CATS, styleOf, effStyle, TRN_NAME, NEW_TRN, LOOK_NAME, PART_NAME, FILTERS } from './styles.mjs?v=2.7';
import { makePlan } from './plan.mjs?v=2.7';
import { Stage, Scene } from './stage.mjs?v=2.7';
import { setupLyrics } from './lyricui.mjs?v=2.7';
import { chroma, findChorus } from './chorus.mjs?v=2.7';
import { allFonts, fontOf, GROUPS } from './fonts.mjs?v=2.7';
import { loadFonts } from './text.mjs?v=2.7';
import { pickRecipe } from './auto.mjs?v=2.7';
import { AudioBufferSink } from './lib/mediabunny.min.mjs?v=2.7';
const VERSION = '2.7';
// 手機常留著舊版網頁畫面、卻抓到新版程式，會卡住沒反應 → 自動重新載入一次最新版
{ const hv = document.querySelector('meta[name=app-ver]')?.content; if (hv !== VERSION) { let done = ''; try { done = sessionStorage.getItem('autocut.reloadFor') || ''; sessionStorage.setItem('autocut.reloadFor', VERSION); } catch { } if (done !== VERSION && !location.search.includes('v=' + VERSION)) { location.replace(location.pathname + '?v=' + VERSION + '&t=' + Date.now()); throw new Error('換成新版中'); } } }
// 出錯時直接在畫面上講，不要安靜卡住
{ const show = m => { const w = document.getElementById('warn'); if (!w || /換成新版中|ResizeObserver|AbortError|停止/.test(m)) return; w.hidden = false; w.textContent = '⚠ 出了一點問題：' + m + '（重新整理網頁通常就好；還是不行請截圖給我）'; };
  addEventListener('error', e => show(e.message || '')); addEventListener('unhandledrejection', e => show(e.reason?.message || String(e.reason || ''))); }

const $ = id => document.getElementById(id);
const hard = () => S.busy && !S.lyBusy;   // 出片中才鎖住；聽歌時可以繼續調
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c.filter(x => x != null)); return e; };
const mmss = s => { s = Math.floor(s + .05); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const MOBILE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform))) document.querySelectorAll('.iosTip').forEach(e => e.hidden = false);   // iPhone 選影片會先轉檔，先講清楚
const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
const RATIO = { '9:16': [1080, 1920], '3:4': [1080, 1440], '1:1': [1080, 1080], '16:9': [1920, 1080] };
const mem = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('autocut.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('autocut.' + k, JSON.stringify(v)); } catch { } }, del: k => { try { localStorage.removeItem('autocut.' + k); } catch { } } };
const copyCanvas = c => { const k = Math.min(1, 110 / Math.min(c.width, c.height)), d = el('canvas', { width: Math.round(c.width * k), height: Math.round(c.height * k) }); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); return d; };

const S = { lyBusy: false, music: null, items: [], span: 'all', own: null, plan: null, A: null, sel: null, shot: -1, busy: false, seed: 1, hist: [], blocks: null, keep: null, nid: 1 };
const O = Object.assign({ style: 'beat', ratio: '9:16', pace: 'auto', order: 'auto', repeat: false, fit: 'auto', fx: 'on', grid: true, autoPick: true, color: true, fade: true, loud: true, orig: 0, deco: true, ly: 'ktv', lFont: 'black', tFont: 'black', lCol: '#ffffff', lHi: '#d4ff3a', lPos: 'bottom', lSize: 1, q: MOBILE ? '720' : '1080', trans: 'all', trSel: '', lookSel: '', partSel: '', filt: '', autoStyle: true, lyAuto: true, lyNet: true }, mem.get('opt', {}));
for (const k of ['tx', 'tf']) if (!O[k] || typeof O[k] !== 'object' || Array.isArray(O[k])) O[k] = {};
O.title = ''; O.sub = ''; O.end = ''; if (!STYLES.some(s => s.id === O.style)) O.style = 'beat'; for (const k of ['lCol', 'lHi']) if (!/^#[0-9a-f]{6}$/i.test(O[k])) O[k] = '#ffffff';
if (!mem.get('v13', 0)) { O.order = 'auto'; O.repeat = false; mem.set('v13', 1); }   // 1.3 起預設不重複
if (!RATIO[O.ratio]) O.ratio = '9:16';

/* ---------- 下方狀態列 ---------- */
const LV = {
  t0: 0, last: 0, p: 0, stop: null, tick: 0,
  on(txt, stop) { this.t0 = this.last = performance.now(); this.p = 0; this.stop = stop; $('live').hidden = false; $('lvX').hidden = !stop; this.txt(txt); clearInterval(this.tick); this.tick = setInterval(() => this.draw(), 500); this.draw(); },
  txt(t) { $('lvT').textContent = t; }, ping() { this.last = performance.now(); },
  set(p) { if (p > this.p + .0005) { this.p = p; } this.ping(); },
  draw() { const n = performance.now(), el = (n - this.t0) / 1000, idle = (n - this.last) / 1000; $('lvB').style.width = (this.p * 100).toFixed(1) + '%'; $('lvDot').style.background = idle < 8 ? '#4ade80' : idle < 45 ? '#facc15' : '#f87171'; const left = this.p > .04 ? `，約剩 ${mmss(el / this.p * (1 - this.p) + .5)}` : ''; $('lvS').textContent = `${Math.round(this.p * 100)}%　已花 ${mmss(el)}${left}` + (idle >= 45 ? '　很久沒動靜，可以按停止再試' : idle >= 8 ? '　這一步比較久，請等一下' : '　正在跑'); },
  off() { clearInterval(this.tick); $('live').hidden = true; this.stop = null; },
};
$('lvX').onclick = () => LV.stop?.();

/* ---------- 音樂 ---------- */
let mTok = 0;
async function setMusic(f) {
  const tok = ++mTok; stopPlay(); S.music = null; S.autoDone = false; $('mName').textContent = f.name; $('mState').textContent = '讀取中…'; if (!S.items.some(i => !i.ready && !i.bad)) TO.show('讀取音樂、聽節拍中…'); $('mBox').hidden = true; schedule();
  try {
    const d = await decode(f); if (tok !== mTok) return; if (d.dur < 2) throw new Error('音樂太短（不到 2 秒）');
    if (d.dur > 900) throw new Error('音樂超過 15 分鐘，請先剪短');
    const y = toMono(d.L, d.R); const A = await analyze(y, p => { if (tok === mTok) { $('mState').textContent = `聽節拍 ${Math.round(p * 100)}%`; if (!S.items.some(i => !i.ready && !i.bad)) TO.show(`讀取音樂：聽節拍 ${Math.round(p * 100)}%`); } }); if (tok !== mTok) return;
    const Ch = await chroma(y, p => { if (tok === mTok) $('mState').textContent = `找副歌 ${Math.round(p * 100)}%`; }).catch(() => null); if (tok !== mTok) return;
    let tags = {}, inp; try { inp = openVideo(f); tags = await inp.getMetadataTags() || {}; } catch { } finally { try { inp?.dispose?.(); } catch { } } if (tok !== mTok) return;
    S.music = { file: f, name: f.name.replace(/\.[^.]+$/, ''), L: d.L, R: d.R, A, Ch, dur: d.dur, peaks: peaks(y), tags: { title: tags.title || '', artist: tags.artist || '', lyrics: tags.lyrics || '' } };
    S.chorus = findChorus(A, Ch); S.span = S.chorus ? 'chorus' : 'all'; S.own = S.chorus ? [S.chorus.a, S.chorus.b] : [0, Math.min(d.dur, 30)];
    $('mState').textContent = `${mmss(d.dur)}・${Math.round(A.bpm)} 拍/分`; if (!S.items.some(i => !i.ready && !i.bad)) TO.show(`✅ 音樂讀好了：${S.music.name}`, true); $('mBox').hidden = false; segUI(); applySpan(); LU.newMusic();
  } catch (e) { if (tok === mTok) { TO.hide(); $('mState').textContent = '讀不到'; $('mName').textContent = e.message?.startsWith('音樂') || /[一-鿿]/.test(e.message || '') ? e.message : '這個音樂檔讀不到，請換 MP3、WAV 或 M4A'; } }
}
function peaks(y) { const n = 900, o = new Float32Array(n), k = y.length / n; for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * k); j < (i + 1) * k; j += 7) m = Math.max(m, Math.abs(y[j] || 0)); o[i] = m; } return o; }
function spanNow() { const m = S.music; if (!m) return [0, 0]; if (S.span === 'all' || (S.span === 'chorus' && !S.chorus)) return [0, m.dur]; if (S.span === 'chorus') return [S.chorus.a, S.chorus.b]; if (S.span === 'own') return S.own; return hotSpan(m.A, +S.span); }
function applySpan() {
  const m = S.music; if (!m) return; const [a, b] = spanNow(), i = Math.round(a * SR), j = Math.min(m.L.length, Math.round(b * SR));
  S.cut = { L: m.L.subarray(i, j), R: m.R.subarray(i, j), a: i / SR, b: j / SR }; S.A = a === 0 && b === m.dur ? m.A : sliceAnalysis(m.A, i / SR, j / SR); S.A.dur = (j - i) / SR;
  if (S.url) URL.revokeObjectURL(S.url); S.url = URL.createObjectURL(wavBlob(S.cut.L, S.cut.R)); audio.src = S.url;
  $('mInfo').textContent = `影片會做成 ${S.A.dur.toFixed(1)} 秒` + (a === 0 && b === m.dur ? '（跟音樂一樣長）' : S.span === 'chorus' ? `（自動抓的副歌 ${mmss(a)} ～ ${mmss(b)}，${S.chorus.how}；不對可以按「自己選」）` : `（取音樂的 ${mmss(a)} ～ ${mmss(b)}）`) + `，抓到 ${S.A.beats.length} 個節拍、${S.A.drops.length} 個重拍點。`;
  $('sa').value = a.toFixed(1); $('sb').value = b.toFixed(1); $('ownBox').hidden = S.span !== 'own'; lyPick(); drawWave(); S.blocks = null; S.hist = []; newPlan();
}
function drawWave() {
  const m = S.music, c = $('wave'); if (!m || !c.clientWidth) return; const dp = Math.min(2, devicePixelRatio || 1), W = c.width = Math.round(c.clientWidth * dp), H = c.height = Math.round(84 * dp), x = c.getContext('2d'), [a, b] = spanNow();
  x.clearRect(0, 0, W, H); const n = m.peaks.length; for (let i = 0; i < n; i++) { const t = i / n * m.dur, h = Math.max(1, m.peaks[i] * H * .46); x.fillStyle = t >= a && t <= b ? '#e0b25a' : '#3d3528'; x.fillRect(i / n * W, H / 2 - h, Math.max(1, W / n - .5), h * 2); }
  x.fillStyle = '#ff7a3c'; for (const d of m.A.drops) { x.fillRect(d / m.dur * W - dp, 0, 2 * dp, H); }
  if (S.chorus && S.span !== 'chorus') { x.strokeStyle = '#f8e2a4'; x.lineWidth = 2 * dp; x.setLineDash([5 * dp, 4 * dp]); x.strokeRect(S.chorus.a / m.dur * W, dp, (S.chorus.b - S.chorus.a) / m.dur * W, H - 2 * dp); x.setLineDash([]); x.fillStyle = '#f8e2a4'; x.font = `${11 * dp}px sans-serif`; x.fillText('副歌', S.chorus.a / m.dur * W + 4 * dp, 13 * dp); }
}
{
  let drag = null; const c = $('wave'), tx = e => { const r = c.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * S.music.dur; };
  c.onpointerdown = e => { if (!S.music || hard()) return; drag = { t: tx(e), x: e.clientX, mv: false }; c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!drag) return; if (Math.abs(e.clientX - drag.x) > 6) drag.mv = true; if (!drag.mv) return; const t = tx(e); S.span = 'own'; S.own = [Math.min(t, drag.t), Math.max(t, drag.t)]; drawWave(); };
  c.onpointerup = c.onpointercancel = () => { if (drag?.mv) { fixOwn(); segUI(); applySpan(); } drag = null; };
}
function fixOwn() { let [a, b] = S.own; const D = S.music.dur; a = Math.max(0, Math.min(a || 0, D - 2)); b = Math.min(D, Math.max(a + 2, b || 0)); S.own = [a, b]; }
for (const id of ['sa', 'sb']) $(id).onchange = () => { if (!S.music || hard()) return; S.own = [+$('sa').value, +$('sb').value]; fixOwn(); applySpan(); };
function segUI() { for (const b of $('spanSeg').children) { b.classList.toggle('on', b.dataset.v === S.span); const n = +b.dataset.v; b.hidden = (n > 0 && S.music && n >= S.music.dur) || (b.dataset.v === 'chorus' && !S.chorus); } }
$('spanSeg').onclick = e => { const v = e.target.dataset?.v; if (!v || hard() || v === S.span) return; if (v === 'own' && S.music) S.own = spanNow(); S.span = v; segUI(); applySpan(); };
/** 有歌詞時：自己選段落可以直接挑「從哪一句唱到哪一句」 */
function lyPick() {
  const B = $('lyPick'), cs = S.ly?.cues || []; B.hidden = S.span !== 'own' || cs.length < 2 || !S.music; if (B.hidden) return;
  const [a, b] = S.own, opt = (c, i, v) => el('option', { value: i, textContent: `${mmss(v)}　${c.text.slice(0, 18)}` }), sa = el('select', {}, ...cs.map((c, i) => opt(c, i, c.s))), sb = el('select', {}, ...cs.map((c, i) => opt(c, i, c.e)));
  let ia = cs.findIndex(c => c.e > a + .3); if (ia < 0) ia = 0; let ib = cs.length - 1; while (ib > ia && cs[ib].s > b - .3) ib--; sa.value = ia; sb.value = ib;
  const go = () => { if (hard()) return; const i = +sa.value, j = Math.max(i, +sb.value), beats = S.music.A.beats; let s0 = Math.max(0, cs[i].s - .3), e0 = Math.min(S.music.dur, cs[j].e + .4); for (const q of beats) if (q.t <= s0) s0 = Math.max(0, q.t); else break; const nb = beats.find(q => q.t >= e0); if (nb) e0 = nb.t; S.own = [s0, e0]; fixOwn(); applySpan(); };
  sa.onchange = sb.onchange = go; B.replaceChildren(el('span', { textContent: '照歌詞選：從 ' }), sa, el('span', { textContent: ' 唱到 ' }), sb);
}
function reChorus() { // 歌詞變了 → 副歌用歌詞重新找
  const m = S.music; if (!m) return; const c = findChorus(m.A, m.Ch, S.ly?.cues || [], LU.chorusMarks()), old = S.chorus;
  const same = (!c && !old) || (c && old && Math.abs(c.a - old.a) < .05 && Math.abs(c.b - old.b) < .05);
  if (same) return lyPick(); if (S.span === 'chorus') { if (S.busy || S.blocks) return; S.chorus = c; segUI(); applySpan(); } else { S.chorus = c; segUI(); drawWave(); lyPick(); }   // 正在用副歌但不能重排時，先留著舊的，畫面和影片才會一致
}

/* ---------- 素材 ---------- */
let loading = false;
/* ---------- 選檔後的提示（手機選完檔案要等系統準備，畫面要讓人知道有在動） ---------- */
const TO = {
  tm: 0, wait: false, t0: 0,
  show(txt, done) { clearTimeout(this.tm); $('toast').hidden = false; $('toast').classList.toggle('ok', !!done); $('toastT').textContent = txt; if (done) this.tm = setTimeout(() => { $('toast').hidden = true; }, 2600); },
  hide() { clearTimeout(this.tm); $('toast').hidden = true; },
};
// 等手機把選好的檔案交過來：一直顯示已等幾秒，這段時間不要再打開相簿（再開一次手機會把剛剛那批丟掉重來）
TO.endWait = () => { TO.wait = false; TO.recv = false; clearInterval(TO.iv); clearTimeout(TO.giveUp); };
for (const id of ['fAll', 'fMusic', 'fMedia', 'fDir']) {
  $(id).addEventListener('click', e => {
    if (TO.wait && (TO.recv || performance.now() - TO.t0 < 1500)) { e.preventDefault(); if (TO.recv) TO.tick(true); return; }
    TO.endWait(); TO.wait = true; TO.t0 = performance.now(); TO.show('正在打開相簿…');
  });
  $(id).addEventListener('cancel', () => { TO.endWait(); TO.hide(); });
}
TO.tick = flash => {
  const sec = Math.round((performance.now() - TO.r0) / 1000);
  TO.show((flash ? '⏳ 還在準備剛剛選的檔案，先不要再選。' : '') + `手機正在準備你選的檔案…已等 ${sec} 秒` + (sec >= 6 ? '（影片越多越久，手機會先把影片整理好才交給程式，十幾支可能要 1～3 分鐘）' : '') + '｜剛剛是按取消的話，點這裡關掉');
};
function backFromPicker() { // 選檔視窗關掉回到網頁，但檔案還沒交過來：一直講在準備、算秒數
  if (!TO.wait || TO.recv || performance.now() - TO.t0 < 300) return;
  setTimeout(() => {
    if (!TO.wait || TO.recv) return; TO.recv = true; TO.r0 = performance.now(); TO.tick(); TO.iv = setInterval(() => TO.tick(), 1000);
    TO.giveUp = setTimeout(() => { if (TO.recv) { TO.endWait(); TO.hide(); } }, 300000);   // 沒選就關掉、又收不到取消通知時，五分鐘後自己收起來
  }, 250);
}
$('toast').onclick = () => { TO.endWait(); TO.hide(); };   // 點一下就收起來
addEventListener('focus', backFromPicker); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') backFromPicker(); });
function loadTip() { // 照片影片讀到第幾個
  const all = S.items.length, left = S.items.filter(i => !i.ready && !i.bad).length; if (!left) return;
  const it = S.loadingNow, p = it && typeof it.p === 'number' && it.type === 'video' ? `（這支影片 ${Math.round(it.p * 100)}%）` : '';
  TO.show(`讀取照片影片：${all - left + 1}／${all}${p}`);
}

function addMedia(files) {
  const have = new Set(S.items.map(i => i.file.name + i.file.size + i.file.lastModified)); let n = 0, skip = 0, odd = 0;
  for (const f of files) { if (f.name.startsWith('.') || (!isVideo(f) && !isPhoto(f))) { if (!f.name.startsWith('.')) odd++; continue; } const k = f.name + f.size + f.lastModified; if (have.has(k)) { skip++; continue; } have.add(k); S.items.push({ id: S.nid++, file: f, type: isVideo(f) ? 'video' : 'photo', ready: false, bad: '', why: '', must: false, p: 0 }); n++; }
  $('iHint').textContent = skip || odd ? (skip ? `有 ${skip} 個已經放過了，沒有重複加。` : '') + (odd ? `有 ${odd} 個不是照片或影片，略過了。` : '') : '點一下縮圖可以設「一定要用」、換順序或拿掉。';
  grid(); if (n) loadTip(); else if (skip || odd) TO.show(skip ? `這 ${skip} 個已經放過了` : '選的不是照片或影片', true); pump();
}
async function pump() {
  if (loading) return; loading = true;
  for (; ;) {
    const it = S.items.find(i => !i.ready && !i.bad); if (!it) break; S.loadingNow = it; schedule(); loadTip();
    try { await loadItem(it, p => { it.p = p; const s = it.el?.querySelector('s'); if (s) s.textContent = typeof p === 'string' ? p : `看影片 ${Math.round(p * 100)}%`; if (typeof p === 'number' && Math.round(p * 100) % 10 === 0) loadTip(); }, () => S.items.includes(it)); }
    catch (e) { it.bad = /[一-鿿]/.test(e.message || '') ? e.message : '這個檔案讀不到'; }
    tile(it); state();
  }
  S.loadingNow = null; loading = false; markDup(S.items); S.blocks = null; S.hist = []; grid(); newPlan();
  { const ok = S.items.filter(i => i.ready).length, bad = S.items.filter(i => i.bad).length; if (S.items.length) TO.show(`✅ 照片影片讀好了：${ok} 個` + (bad ? `（${bad} 個讀不到）` : ''), true); }
}
function tile(it) {
  const b = it.el || (it.el = el('button', { className: 'it', title: it.file.name })); b.className = 'it'; b.replaceChildren(); b.onclick = () => { S.sel = S.sel === it ? null : it; grid(); };
  if (it.thumb) b.append(it.thumb);
  if (it.bad) { b.classList.add('bad'); b.append(el('s', { textContent: '讀不到' })); } else if (!it.ready) b.append(el('s', { textContent: '讀取中…' }));
  const un = S.plan && !S.dirty && S.plan.unused.includes(it.id); if (it.ready && ((it.weak && !it.must && O.autoPick) || un)) b.classList.add('off');
  if (it.ready) b.append(el('b', { textContent: it.weak && !it.must && O.autoPick ? it.why : un ? '沒用到' : it.type === 'video' ? '▶ ' + mmss(it.dur) : '' }));
  if (it.ready && !b.querySelector('b').textContent) b.querySelector('b').remove(); if (it.must) b.append(el('em', { textContent: '⭐' })); if (S.sel === it) b.classList.add('sel'); return b;
}
const shown = () => O.order === 'time' ? S.items.slice().sort((a, b) => (a.ready ? a.date : 9e15) - (b.ready ? b.date : 9e15) || a.idx - b.idx) : S.items;   // 畫面上看到的順序
function grid() {
  S.items.forEach((it, i) => it.idx = i); const L = shown();
  $('grid').replaceChildren(...L.map(tile)); $('bClear').hidden = !S.items.length; state(); itemBar();
}
function state() { const r = S.items.filter(i => i.ready), v = r.filter(i => i.type === 'video').length, bad = S.items.filter(i => i.bad).length, w = S.items.length - r.length - bad; $('iState').textContent = S.items.length ? `照片 ${r.length - v}・影片 ${v}` + (w ? `・讀取中 ${w}` : '') + (bad ? `・讀不到 ${bad}` : '') : '0 個'; }
function itemBar() {
  const it = S.sel, B = $('itemBar'); if (!it || !S.items.includes(it)) { B.hidden = true; S.sel = null; return; } B.hidden = false;
  const bt = (t, f, dis) => el('button', { textContent: t, onclick: () => { if (!hard()) f(); }, disabled: !!dis });
  const mv = d => () => { if (O.order === 'time') S.items = shown(); const i = S.items.indexOf(it), j = i + d; if (j < 0 || j >= S.items.length) return; S.items.splice(i, 1); S.items.splice(j, 0, it); O.order = 'mine'; S.blocks = null; mem.set('opt', O); opts(); grid(); newPlan(); };
  B.replaceChildren(el('p', { textContent: it.bad ? `${it.file.name}：${it.bad}` : it.file.name + (it.why ? `（${it.why}，預設不用）` : '') }), el('div', { className: 'row' },
    it.bad ? null : bt(it.must ? '⭐ 取消一定要用' : '⭐ 一定要用', () => { it.must = !it.must; S.blocks = null; markDup(S.items); grid(); newPlan(); }), bt('← 往前', mv(-1)), bt('往後 →', mv(1)),
    bt('✕ 拿掉', () => { S.items = S.items.filter(x => x !== it); S.sel = null; markDup(S.items); S.blocks = null; S.hist = []; grid(); newPlan(); })));
}
$('bClear').onclick = () => { if (S.busy || !confirm('把放進來的照片影片全部清掉？（不會動到你電腦裡的檔案）')) return; S.items = []; S.sel = null; S.blocks = null; S.hist = []; grid(); newPlan(); };

/* ---------- 選檔、拖拉 ---------- */
function take(files, as) {
  TO.endWait(); if (S.busy) return; files = [...files]; const ly = files.find(f => /\.(txt|lrc|srt)$/i.test(f.name)); files = files.filter(f => !/\.(txt|lrc|srt)$/i.test(f.name)); if (ly && as !== 'music' ) LU.file(ly); if (!files.length) { if (ly) TO.show('✅ 歌詞檔放進來了', true); else TO.hide(); return; }
  if (as === 'music') return setMusic(files[0]);
  const au = files.filter(isAudio); if (au.length && as !== 'media') setMusic(au[0]);
  const rest = files.filter(f => !isAudio(f)); if (rest.length) addMedia(rest);
  if (as === 'media' && au.length && !rest.length) setMusic(au[0]);
}
for (const [id, as] of [['fAll'], ['fMusic', 'music'], ['fMedia', 'media'], ['fDir', 'media']]) $(id).onchange = e => { TO.endWait(); const n = e.target.files.length; if (n) TO.show(`收到 ${n} 個檔案，讀取中…`); else TO.hide(); take(e.target.files, as); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('hov'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').classList.remove('hov'); });
addEventListener('drop', async e => {
  e.preventDefault(); $('drop').classList.remove('hov'); const out = [], ents = [...(e.dataTransfer?.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean), plain = [...(e.dataTransfer?.files || [])];
  const walk = async n => { if (n.isFile) out.push(await new Promise((a, b) => n.file(a, b))); else if (n.isDirectory) { const r = n.createReader(); for (; ;) { const l = await new Promise((a, b) => r.readEntries(a, b)); if (!l.length) break; for (const x of l) await walk(x); } } };
  try { for (const n of ents) await walk(n); } catch { } take(out.length ? out : plain);
});

/* ---------- 設定 ---------- */
const OPT = [
  ['autoStyle', '放好素材自動挑套路', [[true, '開'], [false, '關（自己選風格）']]],
  ['ratio', '畫面比例', [['9:16', '直式 9:16'], ['16:9', '橫式 16:9'], ['1:1', '方形 1:1'], ['3:4', '3:4']]],
  ['pace', '剪輯速度', [['slow', '慢'], ['auto', '自動'], ['fast', '快']]],
  ['repeat', '素材不夠長時', [[false, '不重複（放慢、拉長）'], [true, '可以重複出現']]],
  ['order', '素材順序', [['auto', '自動'], ['time', '照拍攝時間'], ['mix', '隨機混排'], ['mine', '照我排的']]],
  ['fit', '橫直不合時', [['auto', '自動'], ['fill', '裁切填滿'], ['full', '完整顯示（模糊底）']]],
  ['fx', '節拍特效', [['on', '強'], ['soft', '弱'], ['off', '關']]],
  ['trans', '轉場', [['all', '跟風格走'], ['cut', '只用直接切']]],
  ['grid', '拼貼（兩三張放一起）', [[true, '開'], [false, '關']]],
  ['autoPick', '自動略過太暗、模糊、重複', [[true, '開'], [false, '關']]],
  ['deco', '風格邊框裝飾', [[true, '開'], [false, '關']]],
  ['color', '風格調色', [[true, '開'], [false, '原色']]],
  ['fade', '結尾淡出', [[true, '開'], [false, '關']]],
  ['orig', '影片原本的聲音（輸出後才聽得到）', [[0, '不要'], [.25, '小聲'], [.6, '大聲']]],
  ['loud', '音量拉到流行歌響度', [[true, '開'], [false, '原音量']]],
  ['lyAuto', '放音樂時自動帶入歌詞', [[true, '開'], [false, '關']]],
  ['lyNet', '上網找歌詞（只送出歌名）', [[true, '開'], [false, '關']]],
  ['q', '輸出畫質', [['1080', '1080p 高畫質'], ['720', '720p 比較快']]],
];
const VISUAL = new Set(['repeat', 'ratio', 'pace', 'order', 'fit', 'trans', 'grid', 'autoPick']);
function opts() {
  $('opts').replaceChildren(...OPT.map(([k, n, vs]) => el('div', { className: 'op' }, el('span', { textContent: n }), el('div', { className: 'row' }, ...vs.map(([v, t]) => el('button', { textContent: t, className: O[k] === v ? 'on' : '', onclick: () => { if (hard() || O[k] === v) return; O[k] = v; mem.set('opt', O); opts(); if (k === 'ratio') thumbs.reset(); if (k === 'order' || k === 'autoPick') grid(); if (['repeat', 'order', 'autoPick', 'grid', 'pace'].includes(k)) { S.blocks = null; S.hist = []; } if (VISUAL.has(k)) newPlan(); else refresh(); } }))))),
    ...[['title', '片頭大標題（可不填）'], ['sub', '片頭小字（可不填）'], ['end', '片尾文字（可不填）']].map(([k, n]) => el('div', { className: 'op' }, el('span', { textContent: n }), el('div', { className: 'row' }, el('input', { type: 'text', maxLength: 30, value: O[k], oninput: e => { O[k] = e.target.value.trim(); refresh(); } })))));
}
const curOpt = () => { const [W, H] = RATIO[O.ratio], k = O.q === '720' ? 2 / 3 : 1; return { ...O, W: Math.round(W * k / 2) * 2, H: Math.round(H * k / 2) * 2, fadeIn: false, fadeOut: O.fade, blocks: S.blocks, lyrics: S.cut ? LU.forSpan(S.cut.a, S.A.dur) : null, seed: S.seed, tx: txOf(styleOf(O.style)), tf: tfOf(styleOf(O.style)) }; };

/* ---------- 模板文字、MV 歌詞 ---------- */
const p2 = n => String(n).padStart(2, '0');
const today = () => { const n = new Date(); return `${n.getFullYear()}.${p2(n.getMonth() + 1)}.${p2(n.getDate())}`; };
const autoVal = d => d === '@date' ? today() : d === '@song' ? (S.music?.tags?.title || S.music?.name || '我的歌') : d === '@artist' ? (S.music?.tags?.artist || '') : d;
/** 這個風格的文字：自己打的優先，空白就用預設 */
function txOf(st) { const o = {}, mine = O.tx[st.id] || {}; for (const [k, , d] of st.tx || []) { const v = mine[k]; o[k] = v == null || v === '' ? autoVal(d) : v.trim(); } return o; }
const tfOf = st => O.tf[st.id] || st.tf || 'black';
const demoLy = L => ({ style: L.ly, font: L.font, color: L.col, hi: L.hi, pos: L.pos, size: L.size, cues: [{ s: .3, e: 3.7, text: '聽見你的聲音' }, { s: 4, e: 7.6, text: '溫柔了歲月' }] });
/** MV 模板：套用它的歌詞樣式、字型、顏色 */
function applyLyr(st) { const L = st.lyr; if (!L) return; Object.assign(O, { ly: L.ly, lFont: L.font, lPos: L.pos, lSize: L.size, lCol: L.col, lHi: L.hi }); LU.sync(); }
let txFor = '';
function txPanel(soft) {
  const st = styleOf(O.style), B = $('txBox'), sl = st.tx || []; if (!sl.length && !st.lyr) { B.hidden = true; txFor = ''; return; }
  if (soft && txFor === st.id + (S.music?.name || '')) return; txFor = st.id + (S.music?.name || ''); B.hidden = false; const mine = O.tx[st.id] ||= {};
  const rows = sl.map(([k, n, d]) => el('div', { className: 'op' }, el('span', { textContent: n }), el('div', { className: 'row' }, el('input', { type: 'text', maxLength: 40, value: mine[k] ?? '', placeholder: autoVal(d) || '（不放字）', oninput: e => { mine[k] = e.target.value; mem.set('opt', O); refresh(); } }))));
  const cur = tfOf(st), sel = el('select', { 'aria-label': '模板字型', onchange: async e => { const id = e.target.value; $('txMsg').textContent = `載入「${fontOf(id).name}」…`; try { await loadFonts(import.meta.url, [id]); O.tf[st.id] = id; mem.set('opt', O); $('txMsg').textContent = ''; refresh(); } catch (er) { $('txMsg').textContent = er.message; e.target.value = tfOf(st); } } },
    ...GROUPS.filter(([g]) => g !== 'all').map(([g, n]) => { const L = allFonts().filter(f => f.g === g); return L.length ? el('optgroup', { label: n }, ...L.map(f => el('option', { value: f.id, textContent: f.name, selected: f.id === cur }))) : null; }));
  const reset = el('button', { className: 'ghost', textContent: '文字和字型恢復預設', onclick: () => { if (hard()) return; O.tx[st.id] = {}; delete O.tf[st.id]; mem.set('opt', O); loadFonts(import.meta.url, [tfOf(st)]).catch(() => { }).then(refresh); txFor = ''; txPanel(); } });
  B.replaceChildren(el('h3', { textContent: `「${st.name}」的文字（直接改，預覽馬上變）` }),
    ...(sl.length ? [...rows, el('div', { className: 'op' }, el('span', { textContent: '文字字型' }), el('div', { className: 'row' }, sel, reset)), el('p', { className: 'dim', textContent: '空白＝用灰字的預設（日期是今天、歌名是音樂檔名）；不想要那行字就打一個空格。' })] : []),
    st.lyr ? el('p', { className: 'dim', textContent: `這是 MV 模板：已經幫你套好歌詞樣式和字型（第 4 步可以再改）。` + (S.ly?.cues?.length ? '' : '放音樂會自動帶入歌詞。') }) : null, el('p', { id: 'txMsg', className: 'dim' }));
  loadFonts(import.meta.url, [cur]).catch(() => { });
}

/* ---------- 特效（像剪映自己換）：轉場、畫面特效、氛圍、濾鏡 ---------- */
const FXROWS = [
  ['trSel', '轉場', '全部片段都用這個轉場', [['', '跟風格'], ['mix', '🎲 隨機炫酷'], ...NEW_TRN.map(k => [k, '✨ ' + TRN_NAME[k]]), ...Object.keys(TRN_NAME).filter(k => !NEW_TRN.includes(k)).map(k => [k, TRN_NAME[k]])]],
  ['lookSel', '畫面特效', '整支影片套的效果', [['', '跟風格'], ['none', '不要'], ...Object.entries(LOOK_NAME).map(([k, n]) => [k, (['tealorange', 'halation', 'grid9', 'grid6'].includes(k) ? '✨ ' : '') + n])]],
  ['partSel', '氛圍', '畫面上飄的東西', [['', '跟風格'], ['none', '不要'], ...Object.entries(PART_NAME).map(([k, n]) => [k, (['flare', 'dust', 'sweep'].includes(k) ? '✨ ' : '') + n])]],
  ['filt', '濾鏡', '調色', [['', '跟風格'], ...Object.entries(FILTERS).map(([k, v]) => [k, (['hd', 'colorful', 'moody', 'afterglow', 'dusk', 'pinknight', 'autumn', 'backlight', 'wkw', 'milk'].includes(k) ? '✨ ' : '') + v[0]])]],
];
let fxDemo = 0;
async function demoTrans() { // 選了轉場：預覽跳到第一個轉場，慢慢播一次給你看（不出聲）
  if (!S.plan || !audio.paused) return; const sh = S.plan.shots.find((x, i) => i > 0 && x.tr.d > 0 && x.t0 > P.t - .01) || S.plan.shots.find((x, i) => i > 0 && x.tr.d > 0); if (!sh) return;
  const n = ++fxDemo, a = sh.t0 - sh.tr.d / 2 - .15, b = sh.t0 + sh.tr.d / 2 + .25;
  for (let t = a; t <= b && n === fxDemo && audio.paused; t += .04) { P.t = t; ui(); await locked(() => paint(t)); await new Promise(r => setTimeout(r, 40)); }
}
function fxPanel() {
  const on = FXROWS.some(([k]) => O[k]);
  $('fxBox').replaceChildren(el('h3', {}, '特效', el('small', { className: 'dim', textContent: '　像剪映一樣自己換；不換就跟上面選的風格走' })),
    ...FXROWS.map(([k, n, tip, vs]) => el('div', { className: 'op fxop' }, el('span', { textContent: n, title: tip }), el('div', { className: 'row tabs fx' }, ...vs.map(([v, t]) => el('button', { textContent: t, className: (O[k] || '') === v ? 'on' : '', onclick: () => {
      if (hard() || (O[k] || '') === v) return; O[k] = v; if (v && k === 'trSel') O.trans = 'all'; if (v && v !== 'none' && (k === 'lookSel' || k === 'filt')) O.color = true; mem.set('opt', O); fxPanel(); opts();
      if (k === 'trSel') { S.hist = []; newPlan(); setTimeout(() => { let n = 0; const w = () => S.dirty ? (++n < 100 && setTimeout(w, 120)) : demoTrans(); w(); }, 250); } else refresh();
    } }))))),
    on ? el('button', { className: 'ghost', textContent: '全部跟風格（清掉自己換的）', onclick: () => { if (hard()) return; const tr = !!O.trSel; for (const [k] of FXROWS) O[k] = ''; mem.set('opt', O); fxPanel(); if (tr) newPlan(); else refresh(); } }) : '');
}
/* ---------- 風格縮圖（會動） ---------- */
const thumbs = {
  raf: 0, last: 0, list: [], at: 0, cat: ['all', ...CATS.map(c => c[0])].includes(mem.get('cat', 'all')) ? mem.get('cat', 'all') : 'all',
  demo() { // 還沒放素材時，用畫的示範圖
    const pal = [['#ff7a59', '#38215e', '#ffd08a'], ['#2bb3c0', '#0c2a4a', '#f5f1d8'], ['#f2c14e', '#7a2e2e', '#fff3c9'], ['#6fcf7a', '#12343b', '#e8ffd9']];
    return pal.map(([a, b, c], i) => { const k = el('canvas', { width: 240, height: 320 }), x = k.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 320); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 240, 320); x.fillStyle = c; x.beginPath(); x.arc(60 + i * 40, 100, 34, 0, 7); x.fill(); for (let j = 0; j < 3; j++) { x.fillStyle = `rgba(10,14,30,${.3 + j * .2})`; x.beginPath(); x.moveTo(0, 320); for (let q = 0; q <= 240; q += 8) x.lineTo(q, 200 + j * 40 + Math.sin(q / (22 + i * 9) + i * 2 + j) * 26); x.lineTo(240, 320); x.fill(); } return { id: 9000 + i, type: 'photo', w: 240, h: 320, focus: [.5, .4], ready: true, date: i, idx: i, score: 1, c: k }; });
  },
  reset() {
    cancelAnimationFrame(this.raf); const mine = S.items.filter(i => i.ready && i.thumb && !i.weak).slice(0, 6).map((i, n) => ({ id: i.id, type: 'photo', w: i.thumb.width, h: i.thumb.height, focus: i.focus, ready: true, date: n, idx: n, score: 1, c: i.thumb })), its = mine.length >= 3 ? mine : this.demo();
    const [RW, RH] = RATIO[O.ratio], k = 256 / Math.max(RW, RH), W = Math.round(RW * k), H = Math.round(RH * k);
    try { this.stage?.dispose(); this.stage = new Stage(el('canvas'), W, H); } catch (e) { $('warn').hidden = false; $('warn').textContent = e.message; return; }
    const beats = []; for (let i = 1; i < 16; i++) beats.push({ t: i * .5, s: i % 2 ? .6 : 1, p: i % 4 }); const A = { dur: 8, bpm: 120, per: .5, beats, drops: [2, 6], energy: new Float32Array(801).fill(.85) };
    const src = { photo: async id => its.find(x => x.id === id).c, frame: async () => null, keepOnly: async () => { }, close() { }, st: new Map() };
    if (!this.list.length) { $('styles').replaceChildren(...STYLES.map(s => { const c = el('canvas'), b = el('button', { className: 'stl', onclick: () => { if (hard() || O.style === s.id) return; O.style = s.id; S.userStyle = true; $('autoMsg').textContent = '你自己選了風格；按「✨ 一鍵成片」會改回自動挑。'; applyLyr(s); mem.set('opt', O); this.mark(); newPlan(); } }, c, el('div', {}, el('b', { textContent: s.name }), el('small', { textContent: s.desc }))); this.list.push({ s, c, b }); return b; })); const io = new IntersectionObserver(es => { for (const e of es) { const x = this.list.find(l => l.b === e.target); if (x) x.vis = e.isIntersecting; } }); for (const x of this.list) io.observe(x.b); }
    for (const x of this.list) { x.c.width = W; x.c.height = H; const opt = { style: x.s.id, W, H, repeat: true, order: 'mine', seed: 7, fit: 'auto', tFont: 'black', fadeIn: false, fadeOut: false, tx: txOf(x.s), tf: tfOf(x.s), lyrics: x.s.lyr ? demoLy(x.s.lyr) : null }; x.sc = new Scene({ stage: this.stage, plan: makePlan(A, its, opt), A, opt, sources: src }); x.drawn = false; }
    this.mark(); this.go();
  },
  mark() {
    for (const x of this.list) { x.b.classList.toggle('on', x.s.id === O.style); x.b.hidden = this.cat !== 'all' && x.s.cat !== this.cat; }
    $('cats').replaceChildren(...[['all', `全部 ${STYLES.length}`], ...CATS.map(([c, n]) => [c, `${n} ${STYLES.filter(s => s.cat === c).length}`])].map(([c, n]) => el('button', { textContent: n, className: this.cat === c ? 'on' : '', onclick: () => { this.cat = c; mem.set('cat', c); this.mark(); $('styles').scrollTo({ top: 0, left: 0 }); } })));
    $('stName').textContent = '目前：' + styleOf(O.style).name; txPanel();
    const cs = styleOf(O.style), want = [tfOf(cs), cs.lyr?.font].filter(Boolean);   // 只先載目前選的，小圖缺字型會用預設字 loadFonts(import.meta.url, want).catch(() => { });
  },
  go() {
    cancelAnimationFrame(this.raf); const st = this.stage; let wait = false;
    const f = n => {
      if (st !== this.stage) return; this.raf = requestAnimationFrame(f); if (wait || n - this.last < (MOBILE ? 160 : 66) || S.busy || loading || TO.wait || document.hidden) return; const hold = !audio.paused; this.last = n; wait = true;
      (async () => { const L = this.list.filter(x => x.vis && !x.b.hidden && !(hold && x.drawn && x.s.id !== O.style)), max = MOBILE ? 1 : 8; for (let q = 0; q < Math.min(max, L.length); q++) { const x = L[(this.at + q) % L.length]; const t = (n / 1000) % 7.6 + .2, c = await x.sc.load(t); if (st !== this.stage) return; x.sc.draw(t, c); x.c.getContext('2d').drawImage(st.cv, 0, 0); x.drawn = true; } this.at = L.length ? (this.at + Math.min(max, L.length)) % L.length : 0; })().catch(() => { }).finally(() => { wait = false; });
    }; this.raf = requestAnimationFrame(f);
  },
};

/* ---------- 排剪輯、預覽 ---------- */
const audio = new Audio(); audio.preload = 'auto';
const P = { stage: null, scene: null, src: null, lock: Promise.resolve(), tok: 0, t: 0 };
const locked = fn => (P.lock = P.lock.then(fn, fn).catch(e => console.warn(e)));
let pend = 0;
function schedule() { // 缺什麼就講
  const ok = S.items.some(i => i.ready && (O.autoPick ? !i.weak || i.must : true)) || S.items.some(i => i.ready), need = []; if (!S.music) need.push($('mState').textContent.includes('讀取') || $('mState').textContent.includes('聽節拍') ? '音樂讀取中…' : '先放一首音樂'); if (!ok) need.push(loading ? '照片影片讀取中…' : '再放照片或影片');
  $('need').textContent = need.join('，'); const can = !need.length && !!S.plan && !S.dirty && !loading && !hard(); for (const id of ['bPlay', 'bDice', 'seek']) $(id).disabled = !can; $('bOut').disabled = !can || S.busy; $('bUndo').disabled = !can || !S.hist.length; $('bGo').hidden = !can || S.seePrev; $('bBig').hidden = !can || !audio.paused;
  if (!need.length && loading) $('pState').textContent = '素材讀取中…'; return !need.length;
}
function newPlan() { S.dirty = true; stopPlay(); schedule(); clearTimeout(pend); if (!loading) pend = setTimeout(build, 180); }
async function build() {
  if (loading || hard()) return; if (!S.music || !S.items.some(i => i.ready)) { S.plan = null; S.dirty = false; $('tlWrap').hidden = true; schedule(); return; }
  if (O.autoStyle && !S.autoDone && !S.userStyle && S.items.filter(i => i.ready && !i.bad).length >= 2) { let ok = null; try { ok = autoPick(); } catch (e) { S.autoDone = true; console.warn(e); } if (ok) return; }
  S.items.forEach((it, i) => it.idx = i); const plan = makePlan(S.A, S.items, curOpt()); if (!plan) return; S.plan = plan; S.dirty = false; if (S.keep == null) S.shot = -1;
  const ready = S.items.filter(i => i.ready && !i.bad).length, n = plan.blocks.length, vs = S.items.filter(i => i.ready && i.type === 'video' && !plan.unused.includes(i.id)).reduce((a, i) => a + i.dur, 0); $('pState').textContent = `${n} 段` + (S.blocks ? '（自己調過）' : '');
  $('pInfo').textContent = `${S.A.dur.toFixed(1)} 秒、${n} 段` + (vs ? `（影片共 ${mmss(vs)} 分配進來）` : '') + (plan.unused.length ? `，${ready} 個素材裡有 ${plan.unused.length} 個沒用到（灰色的）` : `，${ready} 個素材全用上了`) + (plan.passes > 1 ? `。素材比較少，會重複出現約 ${plan.passes} 次` : plan.shortV ? '。影片總長比音樂短很多，有些會放慢再停住，多放幾個會更好看' : plan.longest > 12 ? `。素材比較少，最長的一段會播 ${plan.longest.toFixed(0)} 秒，多放幾個會更好看` : '') + '。';
  for (const it of S.items) tile(it); timeline(); if (thumbs.n !== Math.min(6, ready)) { thumbs.n = Math.min(6, ready); thumbs.reset(); }
  await scene(); schedule();
}
function scene() {
  const tok = ++P.tok; return locked(async () => {
    if (tok !== P.tok || !S.plan) return; const o = curOpt(), [RW, RH] = RATIO[O.ratio], k = (MOBILE ? 480 : 600) / Math.min(RW, RH), W = Math.round(RW * k), H = Math.round(RH * k);
    if (!P.stage || P.stage.W !== W || P.stage.H !== H || P.stage.gl.isContextLost()) { P.stage?.dispose(); const c = el('canvas'); $('stageBox').querySelector('canvas').replaceWith(c); P.stage = new Stage(c, W, H); }
    await P.src?.dispose(); P.src = new Sources(S.items, Math.round(Math.max(W, H) * 1.05)); P.scene = new Scene({ stage: P.stage, plan: S.plan, A: S.A, opt: o, sources: P.src }); P.stage.ovKey = '';
    const t = Math.min(P.t, S.A.dur - .05); await paint(Math.max(0, t));
  });
}
async function paint(t) { const sc = P.scene; if (!sc) return; const c = await sc.load(t); if (sc !== P.scene) return; sc.draw(t, c); }
function refresh() { txPanel(true); if (P.scene && S.plan) { P.scene.opt = curOpt(); P.scene.st = effStyle(P.scene.opt); P.stage.ovKey = ''; if (audio.paused) seekTo(O.end && document.activeElement?.closest?.('.op')?.textContent.startsWith('片尾') ? S.A.dur - 1.2 : document.activeElement?.type === 'text' ? 1.3 : P.t); } }
const nextFrame = f => { let d = 0; const g = () => { if (!d) { d = 1; f(); } }; requestAnimationFrame(g); setTimeout(g, 60); };   // 有些瀏覽器視窗會停掉動畫更新，補一個計時器
let seekN = 0; function seekTo(t) { P.t = t; ui(); const n = ++seekN; return locked(() => n === seekN && paint(t)); }
function ui() { const D = S.A?.dur || 0; if (document.activeElement !== $('seek') || !audio.paused) $('seek').value = D ? P.t / D : 0; $('tm').textContent = `${mmss(P.t)} / ${mmss(D)}`; if (S.plan) { const i = blockOf(P.t), b = $('tl').children[i]; if (b && !b.classList.contains('now')) { $('tl').querySelector('.now')?.classList.remove('now'); b.classList.add('now'); if (!audio.paused) $('tl').scrollTo({ left: b.offsetLeft - $('tl').offsetLeft - 120 }); } } }
function stopPlay() { if (!audio.paused) audio.pause(); $('bPlay').textContent = '▶ 播放'; }
async function play() {
  if (!P.scene || S.dirty || hard()) return; if (P.t > S.A.dur - .1) P.t = 0; audio.currentTime = P.t; try { await audio.play(); } catch { return; } $('bPlay').textContent = '⏸ 暫停'; $('bBig').hidden = true; const sc = P.scene;
  const step = () => locked(async () => { if (audio.paused || sc !== P.scene) return; P.t = Math.min(audio.currentTime, S.A.dur - .01); await paint(P.t); ui(); }).then(() => { if (!audio.paused && sc === P.scene) nextFrame(step); });
  step();
}
audio.onpause = () => { $('bPlay').textContent = '▶ 播放'; schedule(); }; audio.onended = () => { P.t = 0; ui(); schedule(); };
$('bPlay').onclick = () => audio.paused ? play() : stopPlay(); $('bBig').onclick = play; $('stageBox').onclick = e => { if (e.target.tagName === 'CANVAS') audio.paused ? play() : stopPlay(); };
$('seek').oninput = () => { if (!S.A) return; const t = +$('seek').value * S.A.dur; if (!audio.paused) audio.currentTime = t; else seekTo(t); };
$('bDice').onclick = () => { if (hard()) return; remember(); S.seed = 2 + Math.floor(Math.random() * 1e9); S.blocks = null; newPlan(); }; $('bUndo').onclick = () => { const h = !hard() && S.hist.pop(); if (h) { S.seed = h.seed; S.blocks = h.blocks; newPlan(); } };
const blockOf = t => { const B = S.plan.blocks; for (let i = B.length - 1; i >= 0; i--) if (B[i].t0 <= t + .001) return i; return 0; };
const itemOf = id => S.items.find(i => i.id === id);
function remember() { S.hist.push({ seed: S.seed, blocks: S.blocks && S.blocks.map(b => ({ ...b })) }); if (S.hist.length > 40) S.hist.shift(); }
/** 自己調整：先把目前的排法變成可以改的清單 */
function editBlocks(fn) { if (hard() || !S.plan || S.dirty) return; remember(); const l = S.plan.blocks.map(b => ({ ids: [...b.ids], len: b.t1 - b.t0 })); const at = fn(l); S.blocks = l; S.keep = at ?? S.shot; newPlan(); }
const LMIN = .3;
/** 第 i 塊改成從第 t 秒出現（長度不變，前後讓位） */
function moveTo(i, t) { editBlocks(l => { const b = l.splice(i, 1)[0]; let k = 0, acc = 0, best = 1e9, pos = 0, at = 0; for (; k <= l.length; k++) { if (Math.abs(acc - t) < best) { best = Math.abs(acc - t); pos = k; at = acc; } if (k < l.length) acc += l[k].len; } l.splice(pos, 0, b); let d = t - at; const pv = l[pos - 1], nx = l[pos + 1]; if (pv && nx) { d = Math.max(LMIN - pv.len, Math.min(nx.len - LMIN, d)); if (pv.len + d >= LMIN && nx.len - d >= LMIN) { pv.len += d; nx.len -= d; } } return pos; }); }
function setLen(i, v) { editBlocks(l => { const o = l[i + 1] || l[i - 1]; if (!o) return; const d = Math.max(LMIN - l[i].len, Math.min(o.len - LMIN, v - l[i].len)); l[i].len += d; o.len -= d; }); }
function swapTo(i, j) { editBlocks(l => { const b = l.splice(i, 1)[0]; l.splice(j, 0, b); return j; }); }
function timeline() {
  $('tlWrap').hidden = false; let from = -1; if (S.keep != null) { S.shot = Math.min(S.keep, S.plan.blocks.length - 1); S.keep = null; }
  $('tl').replaceChildren(...S.plan.blocks.map((s, i) => {
    const len = s.t1 - s.t0, it = itemOf(s.ids[0]), b = el('button', { title: `${mmss(s.t0)} 出現　${it?.file.name || ''}`, draggable: true, className: S.plan.shots[s.shot].drop ? 'drop1' : '', onclick: () => { if (hard()) return; S.shot = S.shot === i ? -1 : i; shotBar(); if (!audio.paused) audio.currentTime = s.t0 + .02; else seekTo(Math.min(s.t1 - .02, s.t0 + Math.min(.4, len / 2))); } }, it?.thumb ? copyCanvas(it.thumb) : null, el('em', { textContent: s.t0 < 60 ? s.t0.toFixed(1) : mmss(s.t0) }), el('small', { textContent: len.toFixed(1) + ' 秒' }));
    b.style.width = Math.max(52, Math.min(170, len * 16 + 24)) + 'px';
    b.ondragstart = e => { if (hard()) return e.preventDefault(); from = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-tl', '1'); }; b.ondragover = e => { if (from >= 0) { e.preventDefault(); e.stopPropagation(); b.classList.add('over'); } }; b.ondragleave = () => b.classList.remove('over'); b.ondragend = () => { from = -1; }; b.ondrop = e => { if (from < 0) return; e.preventDefault(); e.stopPropagation(); b.classList.remove('over'); const f = from; from = -1; if (f !== i) swapTo(f, i); };
    return b;
  })); shotBar();
}
function shotBar() {
  [...$('tl').children].forEach((b, i) => b.classList.toggle('sel', i === S.shot)); const B = $('shotBar'), B0 = S.plan?.blocks, s = B0?.[S.shot], i = S.shot, n = B0?.length; if (!s) { B.hidden = true; return; } B.hidden = false;
  const names = s.ids.map(id => itemOf(id)?.file.name).join('、'), bt = (t, f, dis) => el('button', { textContent: t, disabled: dis, onclick: () => { if (!hard()) f(); } }), num = (v, f, dis) => el('input', { type: 'number', step: '0.5', min: '0', value: v.toFixed(1), disabled: !!dis, onchange: e => { const q = +e.target.value; if (q >= 0 && !hard()) f(q); else e.target.value = v.toFixed(1); } });
  let li = 0; const its = S.items.filter(x => x.ready && !x.bad), where = new Map(); B0.forEach((b, k) => b.ids.forEach((id, c) => where.set(id, [k, c])));
  const pick = el('div', { className: 'pick' }, ...its.map(it => el('button', { title: it.file.name + (where.has(it.id) ? '（會和它對調）' : '（還沒用到）'), className: s.ids.includes(it.id) ? 'on' : '', onclick: () => { if (s.ids.includes(it.id)) return; editBlocks(l => { const old = l[i].ids[li % l[i].ids.length], w = where.get(it.id); l[i].ids[li % l[i].ids.length] = it.id; if (w && l[w[0]]) l[w[0]].ids[w[1]] = old; }); } }, copyCanvas(it.thumb))));
  B.replaceChildren(el('p', { textContent: `第 ${i + 1} 個：${names}` }),
    el('div', { className: 'row' }, bt('◀ 往前', () => swapTo(i, i - 1), i === 0), bt('往後 ▶', () => swapTo(i, i + 1), i === n - 1), bt('移到最前', () => swapTo(i, 0), i === 0)),
    el('div', { className: 'row tset' }, el('label', {}, '第 ', num(s.t0, q => moveTo(i, q), n < 2), ' 秒出現')), el('div', { className: 'row tset' }, el('label', {}, '長度 ', bt('−', () => setLen(i, s.t1 - s.t0 - .5), n < 2), num(s.t1 - s.t0, q => setLen(i, q), n < 2), bt('＋', () => setLen(i, s.t1 - s.t0 + .5), n < 2), ' 秒')),
    el('p', { textContent: '換成（點已經用到的會兩個對調）：', style: 'margin-top:10px' }), pick);
}

/* ---------- 輸出 ---------- */
async function mixAudio() { // 音樂＋（可選）影片原音
  let L = S.cut.L, R = S.cut.R; const jobs = [];
  if (O.orig > 0) {
    const ctx = new OfflineAudioContext(2, L.length, SR), b = ctx.createBuffer(2, L.length, SR); b.copyToChannel(L, 0); b.copyToChannel(R, 1); const m = ctx.createBufferSource(); m.buffer = b; const g = ctx.createGain(); g.gain.value = O.orig > .4 ? .7 : .85; m.connect(g).connect(ctx.destination); m.start();
    for (const s of S.plan.shots) for (const y of s.layers) if (y.it.type === 'video' && y.it.hasAudio && !y.ramp) jobs.push([s, y]);
    let n = 0; for (const [s, y] of jobs) {
      LV.set(.05 * ++n / jobs.length); if (S.cancel) throw new Error('停止'); const inp = openVideo(y.it.file);
      try {
        const tr = await inp.getPrimaryAudioTrack(); if (!tr || !(await tr.canDecode())) continue; const sp = y.speed || 1, a = y.it.t00 + y.in, len = s.t1 - s.t0, gg = ctx.createGain(), f = Math.min(.08, len / 4); gg.gain.setValueAtTime(0, s.t0); gg.gain.linearRampToValueAtTime(O.orig, s.t0 + f); gg.gain.setValueAtTime(O.orig, s.t1 - f); gg.gain.linearRampToValueAtTime(0, s.t1); gg.connect(ctx.destination);
        for await (const { buffer, timestamp } of new AudioBufferSink(tr).buffers(a, a + len * sp)) { const q = ctx.createBufferSource(); q.buffer = buffer; q.playbackRate.value = sp; q.connect(gg); let at = s.t0 + (timestamp - a) / sp, off = 0; if (at < s.t0) { off = (s.t0 - at) * sp; at = s.t0; } if (off < buffer.duration) q.start(at, off); }
      } catch { } finally { inp.dispose?.(); }
    }
    const o = await ctx.startRendering(); L = o.getChannelData(0); R = o.getChannelData(1);
  }
  if (O.loud) { const r = master(L, R, -10); L = r.L; R = r.R; } else if (O.orig > 0) { let pk = 0; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); if (pk > .98) { const k = .98 / pk; L = L.map(v => v * k); R = R.map(v => v * k); } }
  return [toI16(L), toI16(R)];
}
async function exportVideo() {
  if (S.busy || !S.plan || S.dirty) return; stopPlay(); S.busy = true; S.cancel = false; schedule(); let w, wl; const t0 = performance.now(); $('bOut').textContent = '正在做影片…';
  if (S.outUrl) { URL.revokeObjectURL(S.outUrl); S.outUrl = ''; } $('out').hidden = true; $('out').replaceChildren();
  LV.on('準備聲音', () => { S.cancel = true; LV.txt('正在停止…'); w?.terminate(); stopIt?.(new Error('停止')); }); let stopIt;
  try {
    try { wl = await navigator.wakeLock?.request('screen'); } catch { }
    await P.lock; await new Promise(r => setTimeout(r, 30)); const [L, R] = await mixAudio(); if (S.cancel) throw new Error('停止');
    LV.txt('正在做影片（請不要關掉這個網頁）'); LV.set(.05); const o = curOpt(), fonts = [...new Set([...LU.fontIds(), ...(styleOf(O.style).tx ? [o.tf] : [])])], dur = L.length / SR, base = O.q === '720' ? 6e6 : 12e6;
    const slim = i => ({ id: i.id, type: i.type, file: i.file, img: i.img, name: i.file.name, w: i.w, h: i.h, dur: i.dur, t00: i.t00, focus: i.focus }), ids = new Set(S.plan.shots.flatMap(s => s.layers.map(l => l.id)));
    const plan = { dur, shots: S.plan.shots.map(s => ({ ...s, layers: s.layers.map(({ it, ...l }) => l) })) }; plan.shots[plan.shots.length - 1].t1 = dur;
    const r = await new Promise((ok, no) => {
      stopIt = no; w = new Worker('render.worker.mjs?v=' + VERSION, { type: 'module' }); w.onerror = e => no(new Error('背景程式開不起來：' + (e.message || '請重新整理再試')));
      w.onmessage = ({ data: d }) => { if (d.p != null) LV.set(.05 + .95 * d.p); if (d.error) no(new Error(d.error)); if (d.done) ok(d); };
      w.postMessage({ W: o.W, H: o.H, fps: 30, fonts, L, R, plan, A: { ...S.A }, opt: o, items: S.items.filter(i => ids.has(i.id)).map(slim), bitrate: Math.round(Math.min(base, 320e6 * 8 / dur)) }, [L.buffer, R.buffer]);
    });
    const blob = new Blob([r.done], { type: 'video/mp4' }), name = `${S.music.name}_CINORA_${O.ratio.replace(':', 'x')}.mp4`.replace(/[\\/:*?"<>|]/g, '_'); S.outBlob = blob; S.outUrl = URL.createObjectURL(blob); S.outSec = (performance.now() - t0) / 1000;
    const file = new File([blob], name, { type: 'video/mp4' }), row = el('div', { className: 'row' }, el('a', { className: 'btn on', href: S.outUrl, download: name, textContent: MOBILE ? '⬇ 下載到相簿' : '⬇ 下載影片' }));
    const tip = el('p', { className: 'dim' }); // 手機：一個按鈕存到相簿
    if (IOS && navigator.canShare?.({ files: [file] })) { row.replaceChildren(el('button', { className: 'on', textContent: '⬇ 下載到相簿', onclick: () => navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') { tip.textContent = '存不進去，請長按上面的影片 → 儲存到照片。'; } }) })); tip.textContent = 'iPhone 按下去後，選「儲存影片」就會進相簿（蘋果規定網頁一定要經過這一步）。'; }
    else if (MOBILE) tip.textContent = '下載後會出現在手機相簿（有些手機在「下載」或「Download」相簿裡）。';
    $('out').replaceChildren(el('h2', { textContent: '✅ 影片做好了' }), el('video', { src: S.outUrl, controls: true, playsInline: true }), row, tip, el('p', { className: 'dim', textContent: `${o.W}×${o.H}、${dur.toFixed(1)} 秒、${(blob.size / 1e6).toFixed(0)} MB，花了 ${mmss(S.outSec)}。` + (r.acodec !== 'aac' ? '（這個瀏覽器不能壓 AAC，聲音用 Opus，抖音可能不收，建議改用 Chrome）' : '') })); $('out').hidden = false; setTimeout(() => $('out').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  } catch (e) { if (e.message !== '停止') { $('out').hidden = false; $('out').replaceChildren(el('p', { textContent: '沒有做成功：' + (/[一-鿿]/.test(e.message) ? e.message : '瀏覽器中途出錯（' + e.message + '），可以改選 720p 或關掉其他分頁再試') })); } }
  finally { w?.terminate(); try { wl?.release(); } catch { } LV.off(); S.busy = false; $('bOut').textContent = '輸出影片'; schedule(); itemBar(); if (S.dirty) newPlan(); }
}
$('bOut').onclick = exportVideo;
/* ---------- 一鍵成片：自動挑套路（模板＋濾鏡＋氛圍）再出片 ---------- */
let autoSeed = 1;
function autoPick(reroll) {
  const A = S.A || S.music?.A; if (!A || !S.items.some(i => i.ready && !i.bad)) return null;
  if (reroll) autoSeed++;
  const p = pickRecipe(A, S.items, { lyr: !!S.ly?.cues?.length, seed: autoSeed, avoid: reroll ? O.style : '' }), st = styleOf(p.style);
  Object.assign(O, { style: p.style, filt: p.filt || '', partSel: p.part || '', lookSel: '', trSel: '', trans: 'all', color: true }); applyLyr(st); mem.set('opt', O);
  S.autoDone = true; S.userStyle = false; S.blocks = null; S.hist = []; thumbs.mark(); fxPanel(); opts(); newPlan();
  $('autoMsg').textContent = `✨ 自動選了「${st.name}」` + (p.filt ? `＋濾鏡「${FILTERS[p.filt][0]}」` : '') + (p.part ? `＋氛圍「${PART_NAME[p.part]}」` : '') + `（音樂節奏${p.tempo}；${p.why}）`;
  return p;
}
$('bReroll').onclick = () => { if (hard()) return; if (!autoPick(true)) { TO.show('先把音樂和照片影片丟進來'); setTimeout(() => TO.hide(), 2600); } };
$('bAuto').onclick = async () => {
  if (hard() || S.oneTap) return;
  if (!S.music || !S.items.some(i => i.ready && !i.bad)) { TO.show('先把音樂和照片影片丟進來，再按一鍵成片'); setTimeout(() => TO.hide(), 2600); return; }
  S.oneTap = true; $('bAuto').disabled = true; $('bAuto').textContent = '✨ 挑套路、剪輯中…';
  try {
    if (!S.autoDone || S.userStyle) autoPick();
    let n = 0; for (; n < 3000 && S.music && (S.dirty || loading || !S.plan || S.busy); n++) { if (S.lyBusy) $('bAuto').textContent = '✨ 等歌詞聽完就自動出片…'; if (!S.dirty && !loading && !S.plan && n > 25) break; await new Promise(r => setTimeout(r, 200)); }
    schedule(); if (!$('bOut').disabled) { $('sPrev').scrollIntoView({ behavior: 'smooth' }); await exportVideo(); }
    else TO.show(!S.music ? '音樂被換掉了，請再按一次' : !S.plan ? '素材排不出剪輯，請換幾張照片影片再試' : '還在忙（聽歌詞或讀素材），等一下再按一次', true);
  } finally { S.oneTap = false; $('bAuto').disabled = false; $('bAuto').textContent = '✨ 一鍵成片'; }
};
addEventListener('beforeunload', e => { if (S.busy) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- 開始 ---------- */
$('bHelp').onclick = () => $('help').hidden = false; $('bHelpX').onclick = () => { $('help').hidden = true; mem.set('seen', 1); }; $('help').onclick = e => { if (e.target === $('help')) $('help').hidden = true; };
$('ver').textContent = 'CINORA v' + VERSION; addEventListener('resize', drawWave);
if (typeof VideoEncoder === 'undefined' || typeof OffscreenCanvas === 'undefined') { $('warn').hidden = false; $('warn').textContent = '這個瀏覽器太舊，不能在網頁裡做影片，請改用最新版 Chrome 或 Edge（iPhone 要 iOS 17 以上）。'; }
else { try { const g = document.createElement('canvas').getContext('webgl'), x = g?.getExtension('WEBGL_debug_renderer_info'), n = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; if (/swiftshader|basic render|llvmpipe/i.test(n)) { $('warn').hidden = false; $('warn').textContent = '這個瀏覽器的「圖形加速」沒開，做影片會慢很多。Chrome：右上角 ⋮ →設定→系統→打開「在可用時使用圖形加速功能」→重新啟動。'; } } catch { } }
const LU = setupLyrics({
  $, el, mmss, S, O, mem, LV, MOBILE, onChange: lock => { if (lock) { if (hard()) stopPlay(); schedule(); if (!hard() && S.dirty) newPlan(); } refresh(); }, onCues: () => reChorus(),
  seek: t => { if (!S.cut || S.busy) return; const d = t - S.cut.a; if (d < 0 || d > S.A.dur) return; P.t = Math.max(0, d - .3); if (audio.paused) play(); else audio.currentTime = P.t; },
  mono16: async () => to16k(toMono(S.music.L, S.music.R)),
});
new IntersectionObserver(e => { S.seePrev = e[0].isIntersecting || e[0].boundingClientRect.top < 0; schedule(); }).observe($('stageBox')); $('bGo').onclick = () => $('sPrev').scrollIntoView({ behavior: 'smooth' });
opts(); fxPanel(); segUI(); thumbs.reset(); schedule();
if (location.hostname === 'localhost') window.__t = { S, O, P, take, newPlan, exportVideo, audio, thumbs };   // 本機測試用
navigator.storage?.persist?.().catch(() => { });   // 請瀏覽器別自動清掉下載好的語音辨識檔、字型
/* ---------- 自動檢查新版（主畫面 App 會一直用手機裡存的舊版） ---------- */
let updAt = -1e9;
async function checkUpdate() {
  if (performance.now() - updAt < 60000) return; updAt = performance.now();
  let v = ''; try { v = (await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).v || ''; } catch { return; }
  const num = x => String(x).split('.').map(Number), newer = (a, b) => { const p = num(a), q = num(b); for (let i = 0; i < Math.max(p.length, q.length); i++) { if ((p[i] || 0) !== (q[i] || 0)) return (p[i] || 0) > (q[i] || 0); } return false; };
  if (!v || !newer(v, VERSION) || location.search.includes('v=' + v + '&')) return;   // 已經換過網址還是舊的＝網站還在更新，別一直重整
  const go = () => location.replace(location.pathname + '?v=' + v + '&t=' + Date.now());
  if (!S.busy && !TO.wait && !S.music && !S.items.length) { go(); return; }   // 還沒放東西：直接換新版
  const b = $('upd'); b.textContent = `🆕 有新版 v${v}，點這裡更新` + (S.busy ? '（做完影片再按）' : '（要重新選素材）'); b.hidden = false; b.onclick = () => { if (S.busy) TO.show('正在做影片或聽歌詞，做完再按更新', true); else go(); };
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); }); addEventListener('pageshow', e => { if (e.persisted) { updAt = -1e9; checkUpdate(); } });
checkUpdate();
