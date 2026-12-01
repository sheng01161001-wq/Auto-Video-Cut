// 剪輯風格。trans：[轉場, 比重]；drop：重拍點用的轉場；look 畫面效果、part 飄落粒子、deco 邊框裝飾、frame 照片外框
// grade：sat 飽和、con 對比、temp 冷暖、fade 褪色、sh/hi 暗部亮部染色
const G = o => ({ sat: 1, con: 1, temp: 0, fade: 0, bri: 0, sh: [0, 0, 0], hi: [0, 0, 0], ...o });
export const LOOK = { comic: 1, sketch: 2, neon: 3, pixel: 4, duo: 5, mirror: 6, kaleido: 7, tri: 8, pop: 9, fisheye: 10, cctv: 11, water: 12, ink: 13, oil: 14, thermal: 15, prism: 16, led: 17, mini: 18, old: 19, soft: 20 };
export const PART = { snow: 1, heart: 2, confetti: 3, bokeh: 4, sparkle: 5, rain: 6, petal: 7, ember: 8, bubble: 10, speed: 11, rays: 12 };
export const TRANS = ['cut', 'fade', 'whip', 'zoom', 'spin', 'flash', 'black', 'glitch', 'leak', 'circle', 'blur', 'push', 'roll', 'doors', 'noise', 'strips', 'cube', 'flip', 'heart', 'star', 'ripple', 'pixel', 'clock', 'diag', 'swirl', 'tv', 'rays', 'tiles', 'stretch', 'bounce'];
export const CATS = [['beat', '卡點炫酷'], ['love', '情感浪漫'], ['film', '電影質感'], ['retro', '復古懷舊'], ['vlog', 'Vlog 日常'], ['art', '藝術創意'], ['fest', '節慶主題']];
const T = s => s.split(' ').map(x => { const [a, b] = x.split('*'); return [a, +b || 1]; });   // 'cut*4 whip' → [['cut',4],['whip',1]]
const D = { pace: 1.2, td: .4, fx: {}, grade: G({}), kb: .08, grid: .1, ramp: 0, vig: .2, grain: 0 };
const S = (cat, id, name, desc, trans, drop, o = {}) => ({ ...D, cat, id, name, desc, trans: T(trans), drop: drop.split(' '), ...o, grade: G(o.grade || {}) });
export const STYLES = [
  // 卡點炫酷
  S('beat', 'beat', '動感卡點', '跟鼓點切、放大震動、甩鏡', 'cut*5 whip*2 zoom*2 flash', 'zoom whip flash spin', { pace: 1, td: .3, fx: { punch: .055, shake: .006, rgb: .003, flash: .35 }, grade: { sat: 1.15, con: 1.08 }, kb: .1, grid: .22, ramp: .6, vig: .25 }),
  S('beat', 'hype', '熱血快剪', '超快切換、旋轉、閃白、慢動作', 'cut*5 zoom*2 spin whip*2 flash*2', 'spin zoom flash', { pace: .62, td: .24, fx: { punch: .085, shake: .014, rgb: .006, flash: .5 }, grade: { sat: 1.12, con: 1.2, sh: [-.01, -.005, .02] }, kb: .13, grid: .2, ramp: .85, vig: .4, grain: .02 }),
  S('beat', 'velocity', '變速運鏡', '忽快忽慢、推拉甩、動態模糊', 'whip*3 zoom*3 stretch*2 cut*2', 'zoom whip stretch', { pace: 1.05, td: .42, fx: { punch: .06, shake: .004, rgb: .002 }, grade: { sat: 1.08, con: 1.1 }, kb: .2, ramp: 1, vig: .3 }),
  S('beat', 'glitch', '炫酷故障', '色彩錯位、抖動、電子感', 'glitch*4 cut*4 zoom strips', 'glitch spin flash', { pace: .85, td: .28, fx: { punch: .05, shake: .012, rgb: .011, flash: .25 }, grade: { sat: 1.18, con: 1.15, sh: [.015, -.01, .05], hi: [-.01, .02, .03] }, grid: .15, ramp: .5, vig: .35, grain: .04, scan: .16 }),
  S('beat', 'neon', '霓虹描邊', '輪廓發光、夜店感', 'cut*4 zoom*2 flash glitch', 'zoom flash swirl', { pace: .9, td: .3, look: 'neon', lookA: .75, fx: { punch: .05, rgb: .003, flash: .2 }, grade: { sat: 1.25, con: 1.05 }, vig: .45, ramp: .4 }),
  S('beat', 'cyber', '賽博龐克', '紫青雙色、掃描線、未來感', 'glitch*3 cut*3 tiles pixel', 'glitch tiles flash', { pace: .95, td: .32, look: 'prism', lookA: .35, part: 'sparkle', partA: .5, fx: { punch: .04, shake: .006, rgb: .006 }, grade: { sat: 1.1, con: 1.15, sh: [.06, -.03, .14], hi: [-.06, .04, .08] }, vig: .45, scan: .14, deco: 'hud' }),
  S('beat', 'speed', '漫畫速度線', '集中線衝擊、重拍放大', 'cut*4 zoom*3 whip stretch', 'zoom flash', { pace: .85, td: .26, part: 'speed', partA: .85, fx: { punch: .09, shake: .012, flash: .3 }, grade: { sat: 1.2, con: 1.18 }, kb: .14, ramp: .6 }),
  S('beat', 'strobe', '黑白閃切', '黑白、重拍閃光、俐落', 'cut*6 flash*3 strips', 'flash', { pace: .7, td: .2, fx: { punch: .06, shake: .006, flash: .7 }, grade: { sat: 0, con: 1.35 }, vig: .4, grain: .04, ramp: .5 }),
  S('beat', 'tri', '三分屏', '畫面分三塊、跟拍跳動', 'cut*5 push*2 strips*2', 'strips flash zoom', { pace: 1, td: .3, look: 'tri', fx: { punch: .02, rgb: .003 }, grade: { sat: 1.1, con: 1.05 }, grid: 0, deco: 'tri' }),
  S('beat', 'prism', '稜鏡幻彩', '彩虹色散、跟著節拍擴散', 'zoom*2 cut*3 ripple swirl', 'swirl zoom', { pace: 1, td: .36, look: 'prism', lookA: 1, fx: { punch: .045 }, grade: { sat: 1.2, con: 1.05 }, vig: .3, ramp: .3 }),
  S('beat', 'led', '舞台大螢幕', 'LED 燈點、演唱會感', 'cut*4 tiles*2 flash pixel', 'tiles flash', { pace: .95, td: .32, look: 'led', fx: { punch: .05, flash: .3 }, grade: { sat: 1.3, con: 1.1 }, vig: .4 }),
  // 情感浪漫
  S('love', 'warm', '溫柔回憶', '慢慢淡入淡出、暖色、漏光', 'fade*5 blur*2 leak*2', 'leak fade', { pace: 2.1, td: .8, fx: { punch: .008 }, grade: { sat: .95, temp: .07, fade: .06, hi: [.03, .015, -.02], con: .97 }, kb: .12, vig: .35, grain: .03, leak: .22 }),
  S('love', 'dream', '夢幻光影', '柔光溶解、粉紫色、光暈', 'noise*3 blur*3 leak*2 fade', 'noise leak flash', { pace: 1.8, td: .75, fx: { punch: .012 }, grade: { sat: 1.05, con: .94, fade: .06, bri: .02, sh: [.04, 0, .06], hi: [.03, -.005, .03] }, kb: .12, vig: .25, grain: .01, leak: .3, glow: .45 }),
  S('love', 'love', '甜蜜告白', '飄愛心、愛心轉場、粉色', 'heart*3 fade*3 blur*2', 'heart', { pace: 1.7, td: .8, part: 'heart', partA: .9, fx: { punch: .02 }, grade: { sat: 1.05, con: .96, fade: .04, bri: .02, hi: [.04, 0, .015], sh: [.04, 0, .02] }, glow: .3, kb: .1 }),
  S('love', 'sakura', '櫻花飄落', '花瓣飛舞、日系粉嫩', 'fade*3 blur*2 push leak', 'leak fade', { pace: 1.8, td: .75, part: 'petal', partA: 1, fx: { punch: .01 }, grade: { sat: .98, con: .95, fade: .05, bri: .03, hi: [.03, .005, .02] }, glow: .25, kb: .11, vig: .15 }),
  S('love', 'snow', '初雪', '下雪、冷白柔光', 'fade*4 blur*2 noise', 'noise fade', { pace: 1.9, td: .85, part: 'snow', partA: 1, fx: { punch: .008 }, grade: { sat: .88, con: .98, temp: -.045, fade: .05, bri: .01 }, glow: .25, kb: .1 }),
  S('love', 'rain', '雨天心情', '下雨、水波、憂鬱藍', 'fade*4 ripple*2 blur', 'ripple', { pace: 2, td: .9, look: 'water', lookA: .25, part: 'rain', partA: 1, grade: { sat: .72, con: 1.04, temp: -.06, fade: .05, bri: -.03 }, vig: .5, grain: .02, kb: .1 }),
  S('love', 'star', '星光閃閃', '閃爍星芒、夜空感', 'fade*3 star rays blur*2', 'star rays', { pace: 1.7, td: .75, part: 'sparkle', partA: 1, fx: { punch: .015 }, grade: { sat: 1.08, con: 1.04, sh: [.02, .01, .06] }, glow: .4, vig: .35 }),
  S('love', 'wedding', '婚禮純白', '柔光、散景、白色質感', 'fade*4 rays*2 blur*2', 'rays fade', { pace: 2, td: .9, look: 'soft', lookA: .5, part: 'bokeh', partA: .8, grade: { sat: .9, con: .95, fade: .06, bri: .05, hi: [.02, .015, 0] }, deco: 'goldline', kb: .1, vig: 0 }),
  S('love', 'mist', '朦朧柔焦', '慢推、柔焦、像夢一樣', 'blur*4 fade*3', 'blur', { pace: 2.3, td: 1, look: 'soft', lookA: .8, grade: { sat: .85, con: .93, fade: .08, bri: .02 }, kb: .16, vig: .3, grain: .02, ramp: .2 }),
  // 電影質感
  S('film', 'film', '電影感', '上下黑邊、青橘色調、穩穩推進', 'cut*3 fade*3 black*2 blur', 'black zoom flash', { pace: 1.7, td: .7, fx: { punch: .012 }, grade: { sat: .92, con: 1.14, sh: [-.03, .01, .04], hi: [.04, .012, -.035] }, kb: .1, grid: 0, vig: .5, grain: .035, bars: 1 }),
  S('film', 'noir', '黑白電影', '高反差黑白、強烈光影', 'cut*3 fade*3 black*2', 'black', { pace: 1.8, td: .7, grade: { sat: 0, con: 1.32, bri: -.02 }, grid: 0, vig: .75, grain: .06, bars: 1, kb: .1 }),
  S('film', 'hk', '港風膠片', '綠紅撞色、顆粒、慵懶', 'fade*2 cut*4 leak blur', 'leak black', { pace: 1.5, td: .55, fx: { punch: .01 }, grade: { sat: 1.12, con: 1.1, temp: .035, fade: .05, sh: [-.015, .045, .03], hi: [.07, .015, -.05] }, vig: .55, grain: .07, leak: .18, glow: .2 }),
  S('film', 'golden', '落日金光', '金色光束、逆光感', 'fade*3 rays*3 leak', 'rays', { pace: 1.8, td: .8, part: 'rays', partA: .6, grade: { sat: 1.08, con: 1.04, temp: .09, hi: [.05, .02, -.04] }, vig: .35, kb: .12, glow: .25 }),
  S('film', 'thriller', '冷調懸疑', '藍綠冷色、暗角、黑場', 'black*3 cut*3 fade glitch', 'black glitch', { pace: 1.5, td: .6, fx: { punch: .02, shake: .004 }, grade: { sat: .65, con: 1.2, temp: -.05, bri: -.04, sh: [-.03, .02, .05] }, vig: .8, grain: .05, bars: 1 }),
  S('film', 'epic', '史詩預告', '大黑邊、重拍震撼、火星', 'black*3 cut*3 flash zoom', 'flash zoom black', { pace: 1.35, td: .55, part: 'ember', partA: .9, fx: { punch: .05, shake: .012, flash: .4 }, grade: { sat: .9, con: 1.25, sh: [-.02, 0, .03], hi: [.06, .02, -.05] }, vig: .65, grain: .03, bars: 1, ramp: .4, kb: .14 }),
  S('film', 'mini', '移軸小世界', '上下模糊像模型', 'cut*4 fade*2 push', 'zoom', { pace: 1.4, td: .45, look: 'mini', grade: { sat: 1.2, con: 1.08, bri: .02 }, kb: .06, vig: .2 }),
  // 復古懷舊
  S('retro', 'retro', '復古錄影帶', '褪色顆粒、掃描線、錄影時間', 'roll*2 cut*4 leak glitch', 'roll leak', { pace: 1.2, td: .4, fx: { punch: .015, rgb: .003, shake: .002 }, grade: { sat: .78, con: .94, fade: .1, temp: .05, sh: [.02, 0, .03], hi: [.04, .03, -.03] }, kb: .06, ramp: .1, vig: .5, grain: .09, scan: .1, deco: 'vhs' }),
  S('retro', 'dv', 'DV 觀景窗', '錄影框、REC 紅點、電量', 'cut*5 flash tv', 'tv flash', { pace: 1.2, td: .35, fx: { punch: .02 }, grade: { sat: .95, con: 1.04, bri: .01 }, vig: .25, grain: .04, scan: .05, deco: 'rec' }),
  S('retro', 'ccd', 'CCD 數位相機', '魚眼、偏色、閃光燈', 'flash*4 cut*4', 'flash', { pace: 1.1, td: .3, look: 'fisheye', lookA: .55, fx: { punch: .03, flash: .3 }, grade: { sat: 1.12, con: 1.12, temp: -.02, bri: .03, sh: [0, .01, .04] }, vig: .4, grain: .05, deco: 'date' }),
  S('retro', 'strip', '膠捲底片', '左右底片孔、捲動換片', 'roll*4 cut*2 leak', 'roll', { pace: 1.3, td: .5, fx: { punch: .01 }, grade: { sat: .9, con: 1.06, temp: .04, fade: .05 }, vig: .45, grain: .06, leak: .15, deco: 'film', grid: 0 }),
  S('retro', 'oldfilm', '老電影', '默片黑白、刮痕、跳動', 'black*2 cut*3 fade*2', 'black', { pace: 1.5, td: .55, look: 'old', grade: { con: 1.12 }, vig: .85, grain: .08, kb: .04, grid: 0 }),
  S('retro', 'y2k', '千禧 Y2K', '粉藍雙色、閃亮星星', 'star*2 cut*3 pixel flash', 'star flash', { pace: 1, td: .35, part: 'sparkle', partA: 1, fx: { punch: .04, rgb: .004 }, grade: { sat: 1.2, con: 1.02, bri: .03, sh: [.06, 0, .09], hi: [.02, .03, .06] }, glow: .4, vig: .1, deco: 'y2k' }),
  S('retro', 'cctv', '監視器', '綠色夜視、時間碼、雜訊', 'cut*5 glitch*2 tv', 'glitch tv', { pace: 1.3, td: .35, look: 'cctv', fx: { rgb: .002 }, grade: { con: 1.1 }, vig: .5, grain: .08, deco: 'cctv', grid: 0 }),
  S('retro', 'pixel', '八位元遊戲', '像素方塊、遊戲介面', 'pixel*4 cut*3 tiles', 'pixel', { pace: 1, td: .4, look: 'pixel', fx: { punch: .03 }, grade: { sat: 1.3, con: 1.08 }, vig: 0, deco: 'game' }),
  S('retro', 'polaroid', '旅行相本', '拍立得白框、換頁滑動', 'push*4 fade*2 whip', 'whip push', { pace: 1.5, td: .5, fx: { punch: .015 }, grade: { sat: 1.02, temp: .03, fade: .03 }, kb: .07, grid: .25, grain: .02, frame: 1 }),
  // Vlog 日常
  S('vlog', 'vlog', '活力 Vlog', '滑動、圓形展開、明亮清爽', 'push*3 circle*2 cut*3 doors strips', 'circle doors spin', { pace: 1.15, td: .42, fx: { punch: .025 }, grade: { sat: 1.1, bri: .03, con: 1.02, temp: .015 }, grid: .35, ramp: .25, vig: .08 }),
  S('vlog', 'clean', '簡約乾淨', '只照節拍切換、不加特效', 'cut*8 fade', 'cut', { td: .35, kb: .06, grid: .12, vig: 0 }),
  S('vlog', 'jp', '日系清新', '低對比、偏青、透亮', 'fade*3 cut*4 push', 'fade', { pace: 1.6, td: .55, grade: { sat: .88, con: .9, bri: .06, fade: .04, temp: -.015, sh: [0, .015, .025] }, vig: 0, kb: .07, grid: .15 }),
  S('vlog', 'kr', '韓系奶油', '奶油暖白、柔光、慢節奏', 'fade*3 cut*3 blur', 'fade', { pace: 1.6, td: .6, look: 'soft', lookA: .28, grade: { sat: .9, con: .93, bri: .04, temp: .035, fade: .06, hi: [.02, .012, -.005] }, vig: .05, kb: .08, deco: 'round' }),
  S('vlog', 'mag', '雜誌封面', '大標題、邊框排版', 'cut*3 push*3 diag*2', 'diag push', { pace: 1.4, td: .5, fx: { punch: .015 }, grade: { sat: 1.02, con: 1.1 }, vig: .25, deco: 'mag', grid: 0 }),
  S('vlog', 'scrap', '手帳拼貼', '紙膠帶、手繪小物', 'push*3 bounce*2 cut*2 flip', 'bounce flip', { pace: 1.4, td: .55, fx: { punch: .015 }, grade: { sat: 1.02, con: .98, temp: .02, fade: .03 }, deco: 'scrap', frame: 2, grid: .2, vig: 0 }),
  S('vlog', 'card', '3D 相片', '照片立體浮起、慢慢轉動', 'flip*2 push*2 fade*2 cube', 'cube flip', { pace: 1.6, td: .6, fx: { punch: .015 }, grade: { sat: 1.06, con: 1.04 }, frame: 3, grid: 0, vig: .35 }),
  S('vlog', 'cube', '立體方塊', '3D 翻轉、方塊換頁', 'cube*4 flip*3 tiles', 'cube tiles', { pace: 1.4, td: .6, fx: { punch: .02 }, grade: { sat: 1.1, con: 1.06 }, vig: .2, grid: .15 }),
  S('vlog', 'food', '美食暖調', '鮮豔暖色、近拍推進', 'cut*4 zoom*2 circle', 'zoom circle', { pace: 1.2, td: .4, fx: { punch: .025 }, grade: { sat: 1.25, con: 1.08, temp: .05, bri: .02 }, kb: .16, vig: .3 }),
  S('vlog', 'white', '留白相框', '白色相框、簡約質感', 'fade*3 cut*3 push', 'push', { pace: 1.5, td: .5, grade: { sat: .97, con: 1.02, fade: .02 }, vig: 0, deco: 'white', grid: .15 }),
  // 藝術創意
  S('art', 'comic', '漫畫', '網點、描邊、色塊', 'cut*4 diag*2 bounce strips', 'flash diag', { pace: 1.1, td: .35, look: 'comic', lookA: 1, fx: { punch: .05 }, grade: { sat: 1.1 }, vig: 0, deco: 'comic' }),
  S('art', 'sketch', '鉛筆素描', '線稿、紙張質感', 'fade*3 noise*2 cut*2', 'noise', { pace: 1.6, td: .6, look: 'sketch', vig: .15 }),
  S('art', 'ink', '水墨國風', '墨色暈染、宣紙', 'noise*4 fade*3 ripple', 'noise', { pace: 1.9, td: .9, look: 'ink', vig: .1, deco: 'seal', kb: .1 }),
  S('art', 'oil', '油畫', '筆觸、濃郁色彩', 'fade*3 noise*2 cut', 'noise', { pace: 1.7, td: .7, look: 'oil', grade: { sat: 1.1, con: 1.05 }, vig: .3 }),
  S('art', 'pop', '普普四格', '四格重複、撞色', 'cut*5 tiles*2 flash', 'tiles flash', { pace: 1, td: .35, look: 'pop', fx: { punch: .03 }, vig: 0, grid: 0 }),
  S('art', 'kaleido', '萬花筒', '六角對稱、迷幻', 'swirl*3 spin*2 ripple fade', 'swirl spin', { pace: 1.3, td: .6, look: 'kaleido', fx: { punch: .05 }, grade: { sat: 1.3, con: 1.08 }, vig: .3 }),
  S('art', 'mirror', '鏡像世界', '左右對稱', 'ripple*2 fade*2 cut*3', 'ripple', { pace: 1.3, td: .5, look: 'mirror', fx: { punch: .03 }, grade: { sat: 1.1, con: 1.08 }, vig: .35 }),
  S('art', 'duo', '雙色海報', '紫橘雙色調、海報感', 'cut*4 diag*3 strips', 'diag flash', { pace: 1.1, td: .35, look: 'duo', ca: [.16, .05, .42], cb: [1, .66, .28], fx: { punch: .035 }, vig: 0 }),
  S('art', 'water', '水底世界', '水波折射、氣泡、藍綠', 'ripple*4 fade*2', 'ripple', { pace: 1.6, td: .8, look: 'water', lookA: 1, part: 'bubble', partA: .8, grade: { sat: 1.05, temp: -.04, sh: [-.03, .04, .08] }, vig: .4 }),
  S('art', 'thermal', '熱感應', '紅外線熱像色', 'cut*5 glitch*2 pixel', 'glitch', { pace: 1, td: .3, look: 'thermal', fx: { punch: .04, rgb: .003 }, vig: .2, grain: .03 }),
  // 節慶主題
  S('fest', 'bday', '生日派對', '彩帶紙花、三角旗', 'star*2 bounce*2 push*2 circle', 'star bounce', { pace: 1.3, td: .5, part: 'confetti', partA: 1, fx: { punch: .03 }, grade: { sat: 1.18, bri: .03, con: 1.02, temp: .02 }, deco: 'bday', vig: 0 }),
  S('fest', 'cny', '新春喜慶', '大紅金色、金粉', 'doors*3 circle*2 fade*2', 'doors flash', { pace: 1.4, td: .55, part: 'ember', partA: .8, fx: { punch: .025 }, grade: { sat: 1.18, con: 1.06, temp: .06, sh: [.05, -.01, -.02] }, deco: 'cny', vig: .3 }),
  S('fest', 'xmas', '聖誕節', '下雪、紅綠燈串', 'fade*3 star*2 circle', 'star', { pace: 1.5, td: .6, part: 'snow', partA: .9, fx: { punch: .015 }, grade: { sat: 1.08, con: 1.03, temp: .03 }, deco: 'xmas', glow: .25, vig: .35 }),
  S('fest', 'val', '情人節', '愛心、玫瑰紅、柔光', 'heart*4 blur*2 fade', 'heart', { pace: 1.6, td: .75, part: 'heart', partA: 1, fx: { punch: .02 }, grade: { sat: 1.1, con: 1, sh: [.06, -.01, .02], hi: [.03, 0, .01] }, deco: 'loveframe', glow: .3, vig: .3 }),
  S('fest', 'grad', '畢業青春', '紙花、陽光、光束', 'rays*2 push*2 fade*3 bounce', 'rays', { pace: 1.4, td: .55, part: 'confetti', partA: .55, fx: { punch: .02 }, grade: { sat: 1.1, bri: .03, temp: .03 }, glow: .25, vig: .1 }),
  S('fest', 'baby', '寶貝成長', '泡泡、奶油色、圓角框', 'circle*3 bounce*2 fade*3', 'circle', { pace: 1.6, td: .6, part: 'bubble', partA: .9, fx: { punch: .015 }, grade: { sat: 1.02, con: .95, bri: .04, temp: .03, fade: .04 }, deco: 'round', vig: 0 }),
  S('fest', 'party', '派對狂歡', '彩紙、霓虹色、閃光', 'cut*4 flash*2 spin tiles', 'spin flash', { pace: .9, td: .3, part: 'confetti', partA: .9, fx: { punch: .07, shake: .008, flash: .4, rgb: .004 }, grade: { sat: 1.3, con: 1.1, sh: [.04, -.01, .07] }, ramp: .5, vig: .3, leak: .25 }),
];
export const styleOf = id => STYLES.find(s => s.id === id) || STYLES[0];
