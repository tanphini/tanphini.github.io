import { EVENTS, today } from '../content.js';
import { SITE, ALL } from '../site.js';
import tests from '../data/feedtest.json'; // 測試訂閱通知用，測完把 feedtest.json 清成 []
const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function GET({ site }) {
  const items = ALL.slice(0, 20).map((p) => { const u = new URL(p.url, site); return `<item><title>${x(p.title)}</title><link>${u}</link><guid>${u}</guid><pubDate>${new Date(p.date + 'T00:00:00+08:00').toUTCString()}</pubDate><description>${x(p.excerpt)}</description></item>`; });
  // 還沒辦的活動也放進訂閱：新增或改日期時，訂閱的人會收到通知
  const evs = EVENTS.filter((e) => e.last >= today()).map((e) => { const u = new URL(`/category/events/#${e.id}`, site); const t = [`日期：${e.date}${e.end ? ' 到 ' + e.end : ''}${e.time ? ' ' + e.time : ''}`, e.place && `地點：${e.place}`, e.audience && `對象：${e.audience}`, e.note, e.signup && `報名：${e.signup}`].filter(Boolean).join('；'); return `<item><title>${x('活動｜' + e.title)}</title><link>${u}</link><guid>${u}</guid><description>${x(t)}</description></item>`; });
  // 活動沒有發布日期，跟真的活動格式一樣，才測得準
  const tst = tests.map((t) => { const u = new URL(`/subscribe/trial/${t.id}/`, site); return `<item><title>${x(t.title)}</title><link>${u}</link><guid>${u}</guid>${t.pub ? `<pubDate>${new Date(t.pub).toUTCString()}</pubDate>` : ''}<description>${x(t.text)}</description></item>`; });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${SITE.title}</title><link>${site}</link><description>${SITE.tagline}</description><language>zh-TW</language>${tst.join('')}${evs.join('')}${items.join('')}</channel></rss>`, { headers: { 'Content-Type': 'application/xml' } });
}
