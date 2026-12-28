// 讀後台（Pages CMS）編輯的檔案：content/posts/*.html、content/videos/*.json
// 欄位漏填或網址貼錯時略過那一筆並在建置紀錄提醒，不讓整個網站停擺
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import old from './data/old-posts.json';
const ROOT = path.join(process.cwd(), 'content');
export const CATEGORIES = [
  { slug: 'teach', label: '教學現場', note: '課堂活動、班級經營與教學省思' },
  { slug: 'taigi', label: '台語知識', note: '發音、用法、用字，還有方言調查', topics: ['發音與聲調', '用法與語法', '用字與羅馬字', '有趣的說法', '方言與田野調查'] },
  { slug: 'notes', label: '教甄與師培筆記', note: '本土語教甄、教育心理學與認證的重點整理', topics: ['筆試重點', '經驗與複試', '師培、認證與比賽'] },
  { slug: 'tools', label: '好用資源', note: '輸入法、辭典、練習網站與動畫' },
  { slug: 'events', label: '活動與講座', note: '近期活動，以及講座、研習與入校活動的紀錄' },
  { slug: 'tsokphin', label: '台文作品', note: '詩、散文、小說與教學評論' },
  { slug: 'life', label: '生活隨筆', note: '家裡的味道、習俗，還有大甲媽遶境' },
];
const CAT = Object.fromEntries([...CATEGORIES.map((c) => [c.slug, c.label]), ['arts', '音樂與傳統藝術']]);
const firstPhoto = (html) => html.match(/<img\b[^>]*\ssrc="(\/uploads\/[^"]+)"/i)?.[1];

export const posts = fs.readdirSync(path.join(ROOT, 'posts')).filter((f) => f.endsWith('.html')).flatMap((f) => {
  const id = f.slice(0, -5);
  try {
    const m = fs.readFileSync(path.join(ROOT, 'posts', f), 'utf8').replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    const d = YAML.parse(m[1]);
    if (d.draft) return [];
    const date = String(d.date || '').slice(0, 10);
    if (!d.title || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !CAT[d.category]) throw new Error('標題、日期或分類沒有填');
    const html = m[2], o = old[id] || {};
    return [{ id, title: String(d.title), date, category: d.category, categoryLabel: CAT[d.category], tags: d.tags || [], pubDate: d.pubDate || undefined, topic: d.topic || null, also: [].concat(d.also || []), arts: !!d.arts || d.category === 'arts',
      thumb: d.cover || firstPhoto(html) || null, order: o.order ?? -1, comments: o.comments || [], html }];
  } catch (e) { console.warn(`⚠ 文章 ${f} 略過：${e.message}`); return []; }
}).sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order || b.id.localeCompare(a.id));

// 近期活動：後台填日期、地點、報名網址；日期過了自動移到「辦過的活動」。預覽版（PREVIEW=1）連草稿也顯示
export const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const slot = {};
export const EVENTS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'events.json'), 'utf8')).items || []; } catch (e) { console.warn(`⚠ 活動讀不到：${e.message}`); return []; } })().flatMap((e) => {
  const date = String(e.date || '').slice(0, 10), end = String(e.end || '').slice(0, 10);
  if (e.draft && !process.env.PREVIEW) return [];
  if (!e.title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { console.warn(`⚠ 活動略過（標題或日期沒有填）：${e.title || date}`); return []; }
  slot[date] = (slot[date] || 0) + 1;
  const link = /^(https?:\/\/|\/)/.test(e.signup || '') ? e.signup : '', post = /^(https?:\/\/|\/)/.test(e.post || '') ? e.post : '';
  if (e.signup && !link) console.warn(`⚠ 活動「${e.title}」的報名網址要以 https:// 開頭`);
  return [{ ...e, date, last: end > date ? end : date, end: end > date ? end : '', signup: link, post, id: `ev-${date}${slot[date] > 1 ? '-' + slot[date] : ''}` }];
}).sort((a, b) => a.date.localeCompare(b.date));

const read = (k) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'videos', `${k}.json`), 'utf8')).items || []; } catch (e) { console.warn(`⚠ 影片清單 ${k} 讀不到：${e.message}`); return []; } };
export const ytId = (u = '') => String(u).match(/(?:v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/)?.[1];
// 也收公開的臉書影片（要另外給封面圖 cover）
const fbUrl = (u = '') => (/^https:\/\/(www\.|m\.)?facebook\.com\/.*(videos|reel|watch|share)/.test(u) ? u : '');
const videos = (k) => read(k).flatMap((v) => { const id = ytId(v.url); if (!id && fbUrl(v.url) && v.title) return [{ ...v, id: '', link: v.url, img: v.cover || '/og.png' }]; if (!id || !v.title) { console.warn(`⚠ 影片略過（網址或標題有問題）：${v.title || v.url}`); return []; } return [{ ...v, id, link: `https://www.youtube.com/watch?v=${id}`, img: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` }]; });
// 同一首曲子歸在一起，依第一次出現的順序
const tunes = (k) => {
  const m = new Map();
  for (const v of read(k)) {
    const id = ytId(v.url), name = String(v.tune || '').trim();
    if (!id || !name) { console.warn(`⚠ 曲目略過（網址或曲名有問題）：${name || v.url}`); continue; }
    if (!m.has(name)) m.set(name, { name, items: [] });
    m.get(name).items.push({ id, key: v.key || '看影片', title: v.title || `《${name}》${v.key ? '｜' + v.key : ''}` });
  }
  return [...m.values()];
};
export const VIDEOS = { live: videos('live'), backstage: videos('backstage'), brass: videos('brass'), made: videos('made'), qupai: tunes('qupai'), opening: tunes('opening'), suona: tunes('suona'), stage: read('stage').filter((x) => x.when && x.what) };
const n = (rows) => rows.reduce((s, t) => s + (t.items ? t.items.length : 1), 0);
export const VIDEO_TOTAL = ['live', 'backstage', 'brass', 'made', 'qupai', 'opening', 'suona'].reduce((s, k) => s + n(VIDEOS[k]), 0);
