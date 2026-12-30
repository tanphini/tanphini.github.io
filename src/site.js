import { format } from './format.js';
import { posts, CATEGORIES } from './content.js';
export { CATEGORIES };
export const SITE = {
  name: '陳品怡', roman: 'Tân Phín-î',
  title: '品怡的紀錄空間', titleRoman: 'Phín-î ê kì-lo̍k khong-kan',
  tagline: '記錄台語教學的省思與成長、台語知識、台文作品和傳統音樂',
};
export const inCat = (p, slug) => p.category === slug || p.also.includes(slug) || (slug === 'arts' && p.arts);
const strip = (h) => h.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
// 摘要：開頭若重複標題就略過
const lead = (p) => {
  let t = strip(p.html);
  if (t.startsWith(p.title)) t = t.slice(p.title.length).trim();
  return t.slice(0, p.thumb ? 75 : 130);
};
// 標題裡「」內的短詞，拿來當沒有相片的卡片主角
const keyword = (title) => {
  const m = title.match(/[「〈《]([^」〉》]{1,9})[」〉》]/);
  return m ? m[1] : null;
};
// 台文作品用刊物出刊年月排序與顯示（部落格是後來才補貼的）；其他文章用發文日
const AWARD = { '8233852166': '2023年' };
const when = (p) => {
  const s = p.category === 'tsokphin' && (p.pubDate || AWARD[p.id]);
  if (!s) return { sort: p.date, show: p.date.replaceAll('-', '.') };
  const [, y, m] = s.match(/^(\d{4})年(?:(\d+)月)?/);
  return { sort: `${y}-${(m || '0').padStart(2, '0')}`, show: m ? `${y}.${m.padStart(2, '0')}` : y };
};
export const ALL = posts.map((p) => ({
  ...p,
  when: when(p),
  text: strip(p.html),
  excerpt: lead(p),
  word: keyword(p.title),
  url: `/posts/${p.id}/`,
}));

// 顯示用整理：只改外觀，不改文字。
// 黑灰字、白灰底、從深色模式貼來的淺字深底都拿掉，讓全站一致；紅、藍等刻意標的顏色保留。
const rgb = (c) => {
  c = c.trim().toLowerCase();
  if (c === 'white') return [255, 255, 255];
  if (c === 'black' || c === 'windowtext') return [0, 0, 0];
  let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) { const h = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  m = c.match(/^(?:none )?rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? m.slice(1, 4).map(Number) : null;
};
const neutral = (c) => { const v = rgb(c); return !!v && Math.max(...v) - Math.min(...v) <= 26; };
const cleanStyle = (st) => st
  .replace(/&quot;/g, "'")
  .split(';').filter((d) => {
    const i = d.indexOf(':'); if (i < 0) return false;
    const k = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim();
    if (k === 'color') return !neutral(v);
    if (k === 'background' || k === 'background-color') return !(neutral(v) || /^(transparent|initial|none|0px 0px)$/i.test(v));
    return !/^(letter-spacing|word-spacing|line-height|orphans|widows|font-variant.*|text-indent|text-decoration-.*|-webkit-.*|white-space|outline)$/.test(k);
  }).join(';')
  .replace(/background(-color)?\s*:\s*(#ffff00|yellow|rgb\(255,\s*255,\s*0\))/gi, 'background:#fbe28e')
  .replace(/(^|;)(\s*)color\s*:\s*([^;]+)/gi, (x, a, sp, c) => `${a}${sp}color:${dark(c)}`);
// 原本太淺的橘、綠、桃紅字調深到讀得清楚，色相不變
const NAMED = { red: [255, 0, 0], blue: [0, 0, 255], green: [0, 128, 0], orange: [255, 165, 0] };
const lum = (v) => v.map((n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }).reduce((t, n, i) => t + n * [0.2126, 0.7152, 0.0722][i], 0);
const dark = (c) => {
  let v = rgb(c) || NAMED[c.trim().toLowerCase()];
  if (!v) return c;
  while (1.03 / (lum(v) + 0.05) < 5.2) v = v.map((n) => n * 0.95);
  return `rgb(${v.map(Math.round).join(',')})`;
};
export const pretty = (html, title = '', post = {}) => {
  let pic = 0;
  const out = html
    // 後台編輯器不支援影片檔，內文用「[影片：檔案｜封面圖]」表示，這裡換成播放器
    .replace(/<p>\[影片：([^｜\]<]+)｜([^\]<]+)\]<\/p>/g, '<p><video src="$1" poster="$2" controls muted loop playsinline preload="none" width="540" height="960" aria-label="影片"></video></p>')
    .replace(/<a\b([^>]*)>/gi, (x) => x.replace(/\sstyle="[^"]*"/i, ''))
    .replace(/\sstyle="([^"]*)"/gi, (x, st) => { const c = cleanStyle(st); return c.trim() ? ` style="${c}"` : ''; })
    .replace(/<h1\b[^>]*>(\s|&nbsp;|<br[^>]*>)*<\/h1>/gi, '')
    // 連續空白段落併成一個小間隔；換行最多留兩個
    .replace(/(?:<p\b[^>]*>(?:\s|&nbsp;|\u200b|<br[^>]*>|<\/?span[^>]*>)*<\/p>\s*)+/gi, '<p class="gap"></p>')
    .replace(/(?:<br[^>]*>(?:\s|&nbsp;)*){3,}/gi, '<br><br>')
    .replace(/<(\/?)h1\b/gi, '<$1h2')
    .replace(/<img\b[^>]*>/gi, (x) => { pic += 1; let t = /\salt="[^"]+"/i.test(x) ? x : x.replace(/\salt="[^"]*"/i, '').replace(/<img/i, `<img alt="${title.replace(/"/g, '')} 圖${pic}"`); return /\sloading=/i.test(t) || pic === 1 ? t : t.replace(/<img/i, '<img loading="lazy"'); })
    .replace(/<a\b(?![^>]*\starget=)([^>]*\shref="https?:[^>]*)>/gi, '<a target="_blank" rel="noopener"$1>')
    .replace(/<iframe\b[^>]*>/gi, (x) => { let t = /\stitle="[^"]+"/i.test(x) ? x : x.replace(/<iframe/i, `<iframe title="${title.replace(/"/g, '')} 影片"`); return /\sloading=/i.test(t) ? t : t.replace(/<iframe/i, '<iframe loading="lazy"'); });
  return format(out, post);
};

export const day = (d) => d.replaceAll('-', '.');

// 訂閱：follow.it 的表單網址（2026-12-30 開放）。清成空字串，訂閱欄位就會全部收起來
export const MAIL_FORM = 'https://api.follow.it/subscription-form/j1.eyJhbGciOiJkaXIiLCJlbmMiOiJBMjU2R0NNIiwia2lkIjoiazEifQ..sVwCYTCSD6l-bORW.wIZOJAOEtkp4nXHujlEwbPD_bcU72HmunDciTR8vS_rZAY5HgexmbbPNjJOJXGLtaH_5jU4gceoNwYjh.BS9OvCAZGUJ0xDKfEPr7yQ/8';
// 試用頁 /subscribe/trial/ 用同一個表單
export const TRIAL_FORM = MAIL_FORM;
// 聯絡表單：Google 表單的作答網址（留言存在她的 Google 帳號）
export const CONTACT_FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSfcvyjTYgGl92Y-fLVbCbFV_G8ceGS0Al9SVXTvKLycK9QBmw/viewform';

export const WORKS = ALL.filter((p) => p.category === 'tsokphin').sort((a, b) => b.when.sort.localeCompare(a.when.sort));
// 「關於我」最下面的刊物文章：自動從「台文作品」帶入。標題寫成「〈篇名〉文類-期數期《刊物》」就會出現；校刊不列
// 早期作品只留紀錄，不放連結
const EARLY = [{ name: '〈KANO電影心得〉', kind: '', mag: '《台文通訊BONG報》第 241 期', when: { sort: '2014-04', show: '2014.04' } }];
export const PRINTED = WORKS.filter((p) => !p.title.includes('校刊')).map((p) => {
  const t = p.title.replace(/\u00ad/g, ''), m = t.match(/^(〈.+〉)\s*([^-－–《》]*)\s*[-－–]\s*第?(\d+)期\s*《(.+?)》/);
  return m && { href: p.url, name: m[1], kind: m[2].trim(), mag: `《${m[4]}》第 ${m[3]} 期`, when: p.when };
}).filter(Boolean).concat(EARLY).sort((a, b) => b.when.sort.localeCompare(a.when.sort));
