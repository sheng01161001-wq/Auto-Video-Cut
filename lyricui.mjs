// 歌詞與字型的畫面：貼歌詞、聽歌對時間、逐句修改、歌詞樣式、字型挑選
import * as LY from './lyrics.mjs?v=2.4';
import { LYR, drawLyrics, loadFonts } from './text.mjs?v=2.4';
import { GROUPS, allFonts, fontOf, addMine, delMine, loadMine } from './fonts.mjs?v=2.4';
import { normLine } from './chorus.mjs?v=2.4';

const CHORUS = /chorus|副歌|hook|refrain|高潮/i;
const clean = s => (s || '').replace(/_+/g, ' ').replace(/\(\d+\)|（\d+）|\[[^\]]*\]|【[^】]*】/g, '').replace(/\s*[-－]\s*(official|mv|lyrics?|audio|video).*$/i, '').replace(/\s+/g, ' ').trim();
/** 網路歌詞庫（lrclib.net，免費、不用帳號）：只送歌名和歌手，長度差 3 秒內才算同一首 */
async function netLyrics(title, artist, dur) {
  let t = clean(title), a = clean(artist); if (!a && / - /.test(t)) { const [x, y] = t.split(' - '); a = x.trim(); t = y.trim(); } if (!t) return null;
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 9000);
  try {
    for (const q of a ? [{ track_name: t, artist_name: a }, { q: t }] : [{ q: t }]) {
      const r = await fetch('https://lrclib.net/api/search?' + new URLSearchParams(q), { signal: ctl.signal }); if (!r.ok) continue; const L = await r.json();
      const fit = (Array.isArray(L) ? L : []).filter(x => x && !x.instrumental && Math.abs((x.duration || 0) - dur) < 3 && (x.syncedLyrics || x.plainLyrics));
      fit.sort((p, z) => (!!z.syncedLyrics - !!p.syncedLyrics) || Math.abs(p.duration - dur) - Math.abs(z.duration - dur));
      if (fit[0]) return { synced: fit[0].syncedLyrics || '', plain: fit[0].plainLyrics || '' };
    }
    return null;
  } finally { clearTimeout(tm); }
}

export function setupLyrics({ $, el, mmss, S, O, mem, LV, MOBILE, onChange, onCues = () => { }, seek, mono16 }) {
  const Y = S.ly = { cues: [], from: '', used: '' }; let target = 'lFont', group = 'all', tok = 0;
  const key = () => S.music ? `ly.${S.music.name}.${Math.round(S.music.dur)}` : '';
  const save = () => { const k = key(); if (k && Y.cues.length) { const l = mem.get('lyKeys', []).filter(x => x !== k); l.push(k); while (l.length > 15) mem.del(l.shift()); mem.set('lyKeys', l); } if (k && Y.cues.length) mem.set(k, { text: $('lyText').value, cues: Y.cues, from: Y.from }); };
  const say = (t, bad) => { $('lyMsg').textContent = t; $('lyMsg').classList.toggle('bad', !!bad); };
  const lines = () => LY.parseLyrics($('lyText').value).map(l => l.text);
  const tell = () => { const n = Y.cues.length, weak = Y.cues.filter(c => c.ratio < .5).length; $('lyState').textContent = n ? `${n} 句` : '沒有'; if (n) say(`有 ${n} 句歌詞` + (Y.from === 'spread' ? '，時間是平均分的，不準，建議按「聽歌對時間」。' : weak ? `，紅底的 ${weak} 句沒把握，點 ▶ 聽一下再改。` : '。') + (O.ly === 'off' ? '目前歌詞樣式選「不放歌詞」。' : ''), weak > n / 2); };
  function set(cues, from) { Y.cues = cues; Y.from = from; if (cues.length && O.ly === 'off') { O.ly = 'ktv'; mem.set('opt', O); } save(); list(); tell(); styles(); onCues(); onChange(); }
  /** 換歌：有存過的就帶回來 */
  function newMusic() { const k = key(), o = k && mem.get(k, null), fresh = Y.fresh; Y.fresh = false; if (Y.pend) { const p = Y.pend; Y.pend = null; set(p, 'file'); } else if (o?.cues?.length && !fresh) { $('lyText').value = o.text || ''; set(o.cues, o.from); say(`用上次做好的歌詞（${o.cues.length} 句）。`); } else { if (Y.cues.length && !fresh) $('lyText').value = ''; Y.cues = []; list(); $('lyState').textContent = '沒有'; say(lines().length ? '歌詞貼好了，按「聽歌對時間」。' : '貼上歌詞或選歌詞檔，再按「聽歌對時間」；沒有歌詞也可以直接聽。'); onCues(); onChange(); auto(); } }
  /** 放音樂就自動帶歌詞：檔案裡的歌詞 → 網路歌詞庫 → 聽歌辨識 */
  let aTok = 0;
  async function auto() {
    const my = ++aTok, m = S.music; if (!m || !O.lyAuto) return; const ok = () => my === aTok && S.music === m && !Y.cues.length, tg = m.tags || {}; let synced = null, plain = '', from = '';
    if (!lines().length) {
      if (tg.lyrics) { from = '音樂檔裡的歌詞'; if (LY.isLrc(tg.lyrics) || LY.isSrt(tg.lyrics)) synced = LY.finish(LY.fromFile(tg.lyrics)); else plain = tg.lyrics; }
      if (!synced?.length && !plain && O.lyNet) { say('正在網路歌詞庫找這首歌的歌詞…'); const r = await netLyrics(tg.title || m.name, tg.artist, m.dur).catch(() => null); if (!ok()) return; if (r?.synced) { synced = LY.finish(LY.fromFile(r.synced)); from = '網路歌詞庫'; } else if (r?.plain) { plain = r.plain; from = '網路歌詞庫'; } }
      if (!ok()) return;
      if (synced?.length) { $('lyText').value = synced.map(c => c.text).join('\n'); set(synced, 'file'); say(`自動帶入歌詞（${from}，${synced.length} 句，時間已經對好）。不對可以按「清掉歌詞」。`); return; }
      if (plain) $('lyText').value = plain.trim();
    }
    if (!ok()) return; const pre = plain ? `找到歌詞（${from}），` : lines().length ? '' : '沒找到現成的歌詞，';
    if (!S.busy) { say(pre + '自動聽歌對時間…' + (MOBILE && !mem.get('asrOk', 0) ? '（第一次要下載約 90 MB 語音辨識檔，之後不用再下載）' : '')); listen(); }
    else say(pre + '按「🎧 聽歌對時間」就會自動辨識歌詞。');
  }
  async function file(f) {
    try {
      const t = await LY.readText(f);
      if (LY.isSrt(t) || LY.isLrc(t)) { const c = LY.finish(LY.fromFile(t)); if (!c.length) throw new Error('這個檔案裡沒有歌詞'); $('lyText').value = c.map(q => q.text).join('\n'); if (S.music) { set(c, 'file'); } else Y.pend = c; Y.fresh = !S.music; say(`讀到 ${c.length} 句，時間已經帶進來。`); }
      else { $('lyText').value = t.trim(); Y.fresh = !S.music; const n = lines().length; if (!n) throw new Error('這個檔案裡沒有歌詞'); say(`讀到 ${n} 句歌詞，按「聽歌對時間」就會自動對上。`); }
    } catch (e) { say(/[一-鿿]/.test(e.message) ? e.message : '這個歌詞檔讀不到', true); }
  }
  async function listen() {
    if (S.busy) return; if (!S.music) return say('先放一首音樂', true); S.busy = S.lyBusy = true; S.cancel = false; let kill; onChange(true);
    LV.on('準備聽歌', () => { S.cancel = true; LV.txt('正在停止…'); kill?.(); });
    const my = ++tok; try {
      await new Promise(r => setTimeout(r, 30)); const y = await mono16(); if (S.cancel) throw new LY.Stop('停止');
      if (MOBILE) mem.set('asrRun', Date.now());   // 聽到一半網頁被手機關掉，下次就知道要換更省記憶體的方式
      const c = await LY.listen(y, lines(), $('lyLang').value, MOBILE, { lv: mem.get('lv', 0), prog: (t, p) => { LV.txt(t); LV.set(p); }, alive: () => LV.ping(), note: t => say(t), stopped: () => S.cancel, onKill: f => { kill = f; } });
      if (my !== tok) return; if (!c.length) throw new Error('沒有聽到歌詞，這首可能是純音樂'); if (!lines().length) $('lyText').value = c.map(q => q.text).join('\n'); S.busy = S.lyBusy = false; mem.set('asrOk', 1); set(c, 'asr');
    } catch (e) { if (!(e instanceof LY.Stop)) say('沒有做成功：' + (/[一-鿿]/.test(e.message) ? e.message : '語音辨識中途出錯，關掉其他吃顯示卡的程式再試（' + e.message + '）'), true); }
    finally { mem.del('asrRun'); LV.off(); S.busy = S.lyBusy = false; onChange(true); }
  }
  const edit = () => { Y.cues.sort((a, b) => a.s - b.s); save(); list(); onCues(); onChange(); };
  function list() {
    const B = $('lyList'); B.hidden = !Y.cues.length; $('lyTools').hidden = !Y.cues.length; $('lyDet').hidden = !Y.cues.length;
    B.replaceChildren(...Y.cues.map((c, i) => el('div', { className: 'lr' + (c.ratio < .5 ? ' weak' : '') },
      el('button', { textContent: '▶', title: '從這句播放', onclick: () => seek(c.s) }),
      el('input', { type: 'number', step: '0.1', min: '0', value: c.s.toFixed(1), title: '開始秒數', onchange: e => { const v = Math.max(0, +e.target.value || 0), d = v - c.s; c.s = v; c.e = Math.max(v + .4, c.e + d); if (c.ct) c.ct = c.ct.map(q => q + d); c.ratio = 1; edit(); } }),
      el('input', { type: 'text', value: c.text, title: '歌詞', onchange: e => { const t = e.target.value.trim(); if (!t) Y.cues.splice(i, 1); else if (t !== c.text) { c.text = t; if ([...t].length !== c.ct?.length) c.ct = undefined; c.ratio = 1; } edit(); } }),
      el('button', { textContent: '✕', title: '刪掉這句', onclick: () => { Y.cues.splice(i, 1); edit(); tell(); } }))));
  }
  const shift = d => { for (const c of Y.cues) { c.s = Math.max(0, c.s + d); c.e = Math.max(c.s + .3, c.e + d); if (c.ct) c.ct = c.ct.map(q => Math.max(0, q + d)); } save(); list(); onCues(); onChange(); };
  /* 樣式小圖 */
  let raf = 0, last = 0; const tiles = [];
  function styles() {
    if (!tiles.length) { $('lyStyles').replaceChildren(...LYR.map(([id, name]) => { const c = el('canvas', { width: 220, height: 124 }), b = el('button', { className: 'lst', onclick: () => { if (S.busy) return; O.ly = id; mem.set('opt', O); styles(); tell(); onChange(); } }, c, el('b', { textContent: name })); tiles.push({ id, c, b }); return b; })); raf = requestAnimationFrame(tick); }
    for (const t of tiles) t.b.classList.toggle('on', t.id === O.ly);
  }
  function tick(n) {
    raf = requestAnimationFrame(tick); if (n - last < 70 || S.busy || document.hidden || $('lyStyles').offsetParent === null) return; const r = $('lyStyles').getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; last = n;
    const real = Y.cues.filter(c => c.text.length > 3).slice(0, 2).map(c => c.text.slice(0, 12)), a = real[0] || '聽見你的聲音', b = real[1] || '溫柔了歲月', t = n / 1000 % 4.4, cues = [{ s: .2, e: 2, text: a }, { s: 2.3, e: 4.2, text: b }];
    for (const q of tiles) { const x = q.c.getContext('2d'), g = x.createLinearGradient(0, 0, 220, 124); g.addColorStop(0, '#4a3a22'); g.addColorStop(1, '#16120b'); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, 220, 124); if (q.id === 'off') { x.fillStyle = '#a8997f'; x.font = '15px sans-serif'; x.textAlign = 'center'; x.fillText('不放歌詞', 110, 68); continue; } drawLyrics(x, 220, 124, t, { style: q.id, cues, font: O.lFont, color: O.lCol, hi: O.lHi, pos: q.id === 'vert' ? 'bottom' : 'mid', size: q.id === 'vert' ? .95 : q.id === 'big' ? 1.5 : 1.75 }, Math.max(0, 1 - n / 1000 % .5 * 4)); }
  }
  /* 字型 */
  const pv = new Map();
  const loadPv = f => { if (f.mine) { loadFonts(import.meta.url, [f.id]).catch(() => { }); return; } if (pv.has(f.id)) return; pv.set(f.id, 1); const ff = new FontFace('PV ' + f.id, `url(${new URL(`fonts/pv/${f.id}.woff2`, import.meta.url)})`); ff.load().then(() => document.fonts.add(ff), () => { }); };
  function fonts() {
    $('fTarget').replaceChildren(...[['lFont', '歌詞字型'], ['tFont', '片頭片尾字型']].map(([k, n]) => el('button', { textContent: `${n}：${fontOf(O[k]).name}`, className: target === k ? 'on' : '', onclick: () => { target = k; fonts(); } })));
    $('fGroups').replaceChildren(...GROUPS.map(([g, n]) => el('button', { textContent: n, className: group === g ? 'on' : '', onclick: () => { group = g; fonts(); } })));
    const L = allFonts().filter(f => group === 'all' || f.g === group); L.forEach(loadPv);
    $('fList').replaceChildren(...L.map(f => { const b = el('button', { className: 'fb' + (O[target] === f.id ? ' on' : ''), onclick: () => pick(f) }, el('span', { textContent: '聽見你的聲音', style: `font-family:${f.mine ? `"KTV ${f.id}"` : `"PV ${f.id}"`},sans-serif` }), el('small', { textContent: f.name })); return b; }), ...(group === 'mine' && !L.length ? [el('p', { className: 'dim', textContent: '還沒有自己的字型。按下面的按鈕加 .ttf、.otf、.woff2，只存在你的瀏覽器。' })] : []));
    const m = fontOf(O[target]); $('fDel').hidden = !m.mine;
  }
  let fTok = 0; async function pick(f) { if (S.busy) return; const my = ++fTok, k = target; $('fMsg').textContent = `載入「${f.name}」…`; try { await loadFonts(import.meta.url, [f.id]); if (my !== fTok) return; O[k] = f.id; mem.set('opt', O); $('fMsg').textContent = f.miss ? `這個字型少一些字（約 ${f.miss} 個），缺的會自動用相近的字型補。` : ''; fonts(); onChange(); } catch (e) { if (my === fTok) $('fMsg').textContent = e.message; } }
  $('fAdd').onchange = async e => { for (const f of e.target.files) try { const id = await addMine(f); group = 'mine'; await pick(fontOf(id)); } catch { $('fMsg').textContent = `「${f.name}」讀不到，請選 .ttf、.otf 或 .woff2`; } e.target.value = ''; };
  $('fDel').onclick = async () => { const f = fontOf(O[target]); if (!f.mine || !confirm(`刪掉自己加的字型「${f.name}」？`)) return; await delMine(f.id); for (const k of ['lFont', 'tFont']) if (O[k] === f.id) O[k] = 'black'; mem.set('opt', O); await use().catch(() => { }); fonts(); onChange(); };
  const use = () => loadFonts(import.meta.url, [...new Set([O.lFont, O.tFont])]);
  /* 顏色大小位置 */
  function look() {
    $('lyOpts').replaceChildren(...[['lPos', '位置', [['top', '上'], ['mid', '中'], ['bottom', '下']]], ['lSize', '大小', [[.8, '小'], [1, '中'], [1.25, '大'], [1.5, '特大']]]].map(([k, n, vs]) => el('div', { className: 'op' }, el('span', { textContent: n }), el('div', { className: 'row' }, ...vs.map(([v, t]) => el('button', { textContent: t, className: O[k] === v ? 'on' : '', onclick: () => { if (S.busy) return; O[k] = v; mem.set('opt', O); look(); onChange(); } }))))),
      el('div', { className: 'op' }, el('span', { textContent: '顏色' }), el('div', { className: 'row' }, ...[['lCol', '文字'], ['lHi', '唱到／強調']].map(([k, n]) => el('label', { className: 'btn' }, n, el('input', { type: 'color', value: O[k], oninput: e => { O[k] = e.target.value; mem.set('opt', O); onChange(); } }))), ...[['#ffffff', '#d4ff3a'], ['#ffffff', '#ff4f7b'], ['#ffffff', '#38b6ff'], ['#fff4d6', '#ffb02e'], ['#ffffff', '#b57bff'], ['#f7f7f2', '#1b22e6']].map(([a, b]) => el('button', { className: 'sw', title: '套用這組顏色', style: `background:linear-gradient(135deg,${a} 50%,${b} 50%)`, onclick: () => { if (S.busy) return; O.lCol = a; O.lHi = b; mem.set('opt', O); look(); onChange(); } })))));
  }
  $('fLyric').onchange = e => { if (e.target.files[0] && !S.busy) file(e.target.files[0]); e.target.value = ''; };
  $('bListen').onclick = listen; $('bSpread').onclick = () => { if (S.busy) return; if (!S.music) return say('先放一首音樂', true); const l = lines(); if (!l.length) return say('先貼上歌詞', true); set(LY.finish(LY.spread(l, S.music.dur)), 'spread'); };
  $('lyText').oninput = () => { if (Y.cues.length && lines().join('\n') !== Y.cues.map(c => c.text).join('\n')) say('歌詞改過了，按「聽歌對時間」重新對。'); };
  $('lyEarly').onclick = () => { if (!S.busy) shift(-.1); }; $('lyLate').onclick = () => { if (!S.busy) shift(.1); }; $('lyClear').onclick = () => { if (S.busy || !confirm('把歌詞全部清掉？')) return; Y.cues = []; $('lyText').value = ''; const k = key(); if (k) mem.set(k, null); list(); tell(); say('歌詞清掉了。'); onCues(); onChange(); };
  $('lySrt').onclick = () => { const u = URL.createObjectURL(new Blob(['﻿' + LY.makeSrt(Y.cues)], { type: 'text/plain' })), a = el('a', { href: u, download: (S.music?.name || '歌詞') + '.srt' }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  if (mem.get('lvv', '') !== '1.9') { mem.del('lv'); mem.set('lvv', '1.9'); }   // 1.9 起手機用小模型，舊的降級紀錄作廢
  let crashed = false; if (MOBILE && mem.get('asrRun', 0)) { crashed = true; mem.del('asrRun'); mem.set('lv', Math.min(2, mem.get('lv', 0) + 1)); }   // 上次聽歌時網頁被關掉：降一級（0 顯示晶片 → 1 處理器 → 2 最小模型）
  loadMine().then(async () => { fonts(); await use(); onChange(); }).catch(() => { }); fonts(); look(); styles(); newMusic();
  if (crashed) say('上次聽歌時網頁被手機關掉了（多半是記憶體不夠），這次會改用更省記憶體的方式聽歌。先關掉其他 App 會更穩。', true);
  /** 給畫面用：換成這一段的時間 */
  const forSpan = (a, dur) => O.ly === 'off' || !Y.cues.length ? null : { style: O.ly, font: O.lFont, color: O.lCol, hi: O.lHi, pos: O.lPos, size: O.lSize, cues: Y.cues.filter(c => c.e > a && c.s < a + dur).map(c => ({ s: c.s - a, e: c.e - a, text: c.text, ct: c.ct?.map(q => q - a) })) };
  const chorusMarks = () => new Set(LY.parseLyrics($('lyText').value).filter(l => CHORUS.test(l.section)).map(l => normLine(l.text)));
  /** MV 模板換了歌詞樣式 → 畫面跟著更新 */
  const sync = () => { styles(); fonts(); look(); tell(); use().catch(() => { }).then(() => onChange()); };
  return { newMusic, file, forSpan, use, chorusMarks, sync, fontIds: () => [...new Set([O.ly !== 'off' && Y.cues.length ? O.lFont : null, O.title || O.sub || O.end ? O.tFont : null].filter(Boolean))] };
}
