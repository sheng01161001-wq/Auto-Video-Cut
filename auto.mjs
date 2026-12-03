// 一鍵成片：看音樂快慢、素材明暗冷暖，自動挑套路（模板＋濾鏡＋氛圍）
import { rng } from './plan.mjs?v=2.3';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 素材顏色：從縮圖算平均亮度、飽和、冷暖、綠、藍天 */
export function colorStats(items) {
  const c = Object.assign(document.createElement('canvas'), { width: 24, height: 24 }), x = c.getContext('2d', { willReadFrequently: true }); let n = 0;
  const s = { bri: 0, sat: 0, warm: 0, green: 0, blue: 0 };
  for (const it of items) {
    if (!it.ready || it.bad || !it.thumb) continue;
    try { x.drawImage(it.thumb, 0, 0, 24, 24); } catch { continue; }
    const d = x.getImageData(0, 0, 24, 24).data; let b = 0, sa = 0, w = 0, g = 0, bl = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, gg = d[i + 1] / 255, bb = d[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb);
      b += .299 * r + .587 * gg + .114 * bb; sa += mx > 0 ? (mx - mn) / mx : 0; w += r - bb;
      if (gg > r * 1.05 && gg > bb * 1.05) g++; if (bb > r * 1.12 && bb >= gg * .95 && mx > .35) bl++;
    }
    const k = d.length / 4; s.bri += b / k; s.sat += sa / k; s.warm += w / k; s.green += g / k; s.blue += bl / k; n++;
  }
  if (!n) return null; for (const k in s) s[k] /= n; return s;
}

// 套路：模板、濾鏡（可空）、氛圍（可空）、適合程度、原因
const R = [
  ['cinema', 'teal', '', f => .6 * f.fast + .6 * f.blue + .3 * f.vid + .2, '天空多、適合大片感'],
  ['impact', '', '', f => 1.1 * f.fast ** 2 + .2 * f.vid, '適合重拍衝擊'],
  ['lightspeed', 'hd', '', f => .8 * f.fast + .3 * f.vid, '適合速度感'],
  ['beat', 'vivid', '', f => .7 * f.fast + .2 * f.dull, '適合跟鼓點切'],
  ['rgbshake', '', '', f => .6 * f.fast + .35 * f.dark, '適合偏暗、有力的畫面'],
  ['velocity', 'teal', '', f => .5 * f.fast + .45 * f.vid, '影片多、適合變速'],
  ['flashw', '', '', f => .55 * f.fast, '適合閃白卡點'],
  ['film', 'film', '', f => .45 * f.mid + .2 * f.dull + .1, '適合電影感'],
  ['golden', 'sunset', '', f => .45 * f.mid + .7 * f.warm, '畫面偏暖'],
  ['hk', 'hk', '', f => .4 * f.mid + .45 * f.dull, '顏色比較淡、適合膠片味'],
  ['bokeh', '', 'bokeh', f => .45 * f.soft + .3 * f.mid, '適合柔和的散景'],
  ['flare', 'warm', '', f => .4 * f.mid + .45 * f.warm, '畫面暖亮'],
  ['burn', 'autumn', '', f => .35 * f.mid + .3 * f.warm + .2 * f.dull, '適合復古膠片'],
  ['vlog', 'vivid', '', f => .5 * f.mid + .3 * (1 - f.vid) + .2 * f.vivid, '照片多、適合輕快 Vlog'],
  ['travel', 'hd', '', f => .4 * f.mid + .35 * f.blue + .25 * f.green, '戶外風景多'],
  ['jp', 'backlight', '', f => .45 * f.soft + .5 * f.green + .2 * f.bright, '綠意多'],
  ['warm', 'cream', '', f => .6 * f.soft + .3 * f.warm, '畫面柔和偏暖'],
  ['dream', 'dusk', '', f => .5 * f.soft + .25 * f.bright, '適合夢幻柔光'],
  ['memory', 'retro', '', f => .5 * f.soft + .3 * f.dull, '顏色淡、適合懷舊'],
  ['double', 'film', '', f => .45 * f.soft + .25 * f.vid, '影片多、適合疊影'],
  ['frost', 'jp', '', f => .45 * f.soft + .25 * f.bright, '畫面亮、適合柔和'],
  ['night', 'pinknight', 'bokeh', f => .3 * f.mid + .9 * f.dark, '畫面偏暗'],
  ['thriller', 'moody', '', f => .3 * f.fast + .7 * f.dark, '畫面偏暗、適合冷調'],
  ['mvcine', 'film', '', f => .55 * f.lyr + .3 * f.soft, '有歌詞'],
  ['mvbig', 'vivid', '', f => .5 * f.lyr + .4 * f.fast, '有歌詞'],
];

/** 挑套路。A＝音樂分析，items＝素材，lyr＝有沒有歌詞，seed 換一個用，avoid 上次的模板 */
export function pickRecipe(A, items, { lyr = false, seed = 1, avoid = '' } = {}) {
  const ok = items.filter(i => i.ready && !i.bad), c = colorStats(ok) || { bri: .5, sat: .35, warm: 0, green: .1, blue: .1 };
  const em = A.energy.length ? A.energy.reduce((a, b) => a + b, 0) / A.energy.length : .5;
  const fast = clamp(clamp((A.bpm - 88) / 52) * .55 + clamp((em - .3) / .4) * .45 + Math.min(.15, A.drops.length * .04));
  const f = {
    fast, soft: 1 - fast, mid: 1 - Math.abs(fast - .5) * 2, vid: ok.length ? ok.filter(i => i.type === 'video').length / ok.length : 0,
    dark: clamp((.36 - c.bri) / .2), bright: clamp((c.bri - .55) / .2), warm: clamp((c.warm - .04) / .12), blue: clamp(c.blue / .25), green: clamp(c.green / .3),
    dull: clamp((.3 - c.sat) / .15), vivid: clamp((c.sat - .4) / .2), lyr: lyr ? 1 : 0,
  };
  const r = rng(seed * 7919 + 13), list = R.map(([style, filt, part, w, why]) => ({ style, filt, part, why, v: w(f) + r() * .3 - (style === avoid ? 9 : 0) })).sort((a, b) => b.v - a.v);
  const top = list.slice(0, 5), pick = seed === 1 ? top[0] : top[Math.floor(r() * top.length)];
  // 素材顏色太淡、太暗時，濾鏡改成能救回來的
  let filt = pick.filt; if (f.dark > .6 && !['moody', 'pinknight', 'night'].includes(filt)) filt = 'hd'; else if (f.dull > .7 && ['film', 'retro', 'hk'].includes(filt) === false && r() < .5) filt = 'colorful';
  return { ...pick, filt, f, tempo: fast > .62 ? '快' : fast < .38 ? '慢' : '中等' };
}
