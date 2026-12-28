// 文章排版整理：不改原文，只在產生網頁時把「一、」「•」「1.」「-----」、空行等寫法換成真正的標題、清單、分隔線。
// 沒有記號、程式看不出來的小標，列在 src/data/heads.json（文章代號 → h2／h3 → 該行文字開頭）。
import { parse } from 'node-html-parser';
import { wordsHtml } from './words.js';
import HEADS from './data/heads.json';

const BLOCK = new Set(['P', 'DIV', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'H2', 'H3', 'H4', 'H5', 'H6', 'HR', 'FIGURE', 'SECTION', 'PRE', 'DETAILS']);
const VOID = /^(br|img|hr|input|wbr|source)$/i;
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0|\u200b|\ufeff/g, ' ').replace(/&#(\d+);/g, (x, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const media = (h) => /<(img|iframe|video|table|audio)\b/i.test(h);
const RULE = /^[-—–_=＊*~－─]{3,}$/;
const MARK = /^(?:[•‧·●◆■▪★☆◎○]|[0-9０-９]{1,3}(?:[.．、)](?![\d０-９]))|[（(][0-9０-９]{1,2}[)）]|[-–](?=\s|[\u4e00-\u9fff]))\s*/;
const CN = /^[一二三四五六七八九十]{1,3}[、.．]\s*\S/, PCN = /^[（(]\s*[一二三四五六七八九十]{1,3}\s*[)）]\s*\S/;
// 沒加粗也看得出是小標的固定用語，以及整行【○○】
const TITLE = /^[~～—\s]*(類題(演練|練習)|考題分析|模擬試題|複選題|參考(書目|資料|文獻)|前言|結語|結論|教學省思|學生回饋)[~～：:\s]*$/, BOX = /^【[^】]{2,14}】$/;
const ENDS = /[。；，,;！!]$/;

// 依 <br> 切成一行一行；跨行的粗體、顏色會在每一行重新開關，不會掉
const lines = (html) => {
  const out = []; let cur = '', open = [];
  for (const t of html.split(/(<[^>]+>)/)) {
    if (/^<br\b/i.test(t)) { out.push(cur + [...open].reverse().map((o) => `</${o.match(/^<(\w+)/)[1]}>`).join('')); cur = open.join(''); continue; }
    cur += t;
    const m = t.match(/^<(\/?)([a-z][\w-]*)/i);
    if (!m || VOID.test(m[2]) || /\/>$/.test(t)) continue;
    if (m[1]) open.pop(); else open.push(t);
  }
  out.push(cur);
  return out;
};
// 把開頭的記號（•、1.、(1)）和後面的內容分開，讓第二行對齊文字
const splitMark = (html, n) => {
  let seen = 0, a = '', b = '', open = [], done = false;
  for (const t of html.split(/(<[^>]+>|&[a-z#0-9]+;)/i)) {
    if (!t) continue;
    if (done) { b += t; continue; }
    if (/^</.test(t)) { a += t; if (/^<\//.test(t)) open.pop(); else if (!VOID.test(t.match(/^<(\w+)/)?.[1] || '')) open.push(t); continue; }
    const chars = /^&/.test(t) ? [t] : [...t];
    let i = 0;
    for (; i < chars.length && seen < n; i++) { a += chars[i]; if (/^&(?!nbsp)/.test(chars[i]) || !/^(\s|&nbsp;|\u200b|\ufeff)$/.test(chars[i])) seen++; }
    if (seen >= n) { done = true; b = open.join('') + chars.slice(i).join(''); a += [...open].reverse().map((o) => `</${o.match(/^<(\w+)/)[1]}>`).join(''); }
  }
  return [a, b.replace(/^((?:<[^>]+>)*)(?:\s|&nbsp;)+/, '$1')];
};
// 只有一項、又短的清單，其實是拿項目符號當小標
const single = (n) => { const li = n.childNodes.filter((c) => c.nodeType === 1); return li.length === 1 && li[0].tagName === 'LI' && !li[0].querySelector('ul,ol,table,img,a,br,iframe,video') && plain(li[0].innerHTML).length <= 30 && !ENDS.test(plain(li[0].innerHTML)); };
const allBold = (h) => { const r = plain(h.replace(/<(strong|b)\b[^>]*>[\s\S]*?<\/\1>/gi, '')); return !r; };

const read = (html, known, plainOnly, want) => {
  const seq = [];
  const walk = (box) => {
    let loose = '';
    const flush = () => { if (plain(loose) || media(loose)) para(loose, ''); loose = ''; };
    for (const n of box.childNodes) {
      if (n.nodeType !== 1 || !BLOCK.has(n.tagName)) { loose += n.toString(); continue; }
      flush();
      const kids = n.childNodes.some((c) => c.nodeType === 1 && BLOCK.has(c.tagName));
      const attr = n.rawAttrs || '';
      if (n.tagName === 'DIV' && !/display:\s*(flex|grid)/.test(attr)) {
        if (kids) walk(n);
        else if (plain(n.innerHTML) || media(n.innerHTML)) para(n.innerHTML, '');
        else if (/border/.test(attr)) seq.push({ k: 'hr' });
      }
      else if (/^[UO]L$/.test(n.tagName) && single(n)) { const li = n.childNodes.find((c) => c.tagName === 'LI'); const kk = known(plain(li.innerHTML)) || (n.tagName === 'UL' ? 'h2' : 'h3'); seq.push(kk === 'p' ? { k: 'raw', h: n.toString() } : { k: kk, h: li.innerHTML.replace(/<\/?p\b[^>]*>/gi, ''), li: true }); }
      else if (n.tagName === 'P') para(n.innerHTML, attr);
      else if (/^H[2-6]$/.test(n.tagName)) { if (plain(n.innerHTML) || media(n.innerHTML)) seq.push(media(n.innerHTML) || plain(n.innerHTML).length > 60 ? { k: 'p', h: n.innerHTML, a: '' } : { k: known(plain(n.innerHTML)) || (n.tagName === 'H2' ? 'h2' : 'h3'), h: n.innerHTML, a: '', sure: true }); }
      else if (n.tagName === 'HR') seq.push({ k: 'hr' });
      else seq.push({ k: 'raw', h: n.toString() });
    }
    flush();
  };
  const para = (inner, attr) => {
    if (/class="(note|gap)/.test(attr)) { seq.push(/gap/.test(attr) ? { k: 'gap' } : { k: 'raw', h: `<p ${attr.trim()}>${inner}</p>` }); return; }
    const ls = lines(inner);
    // 「前言：」單獨一行，後面接內文：第一行當小標籤
    if (!plainOnly && ls.length > 1 && !media(inner) && /^.{2,24}[：:]$/.test(plain(ls[0])) && plain(ls.slice(1).join(''))) { one(ls[0], attr); para(ls.slice(1).join('<br>'), attr); return; }
    if (ls.length > 1 && !media(inner)) {
      const hot = ls.some((l) => { const t = plain(l); return RULE.test(t) || MARK.test(t) || CN.test(t) || PCN.test(t) || known(t) || /^(※|例[：:])/.test(t) || (t && t.length <= 42 && allBold(l)); });
      let buf = [];
      const out = () => { while (buf.length && !plain(buf[0])) buf.shift(); while (buf.length && !plain(buf.at(-1))) buf.pop(); if (buf.length) one(buf.join('<br>'), attr); buf = []; };
      for (const l of ls) {
        const t = plain(l);
        if (!t) { out(); seq.push({ k: 'gap' }); continue; }
        if (hot && (RULE.test(t) || MARK.test(t) || CN.test(t) || PCN.test(t) || known(t) || /^(※|例[：:])/.test(t) || (t.length <= 42 && allBold(l)))) { out(); one(l, attr); } else buf.push(l);
      }
      out();
    } else one(inner, attr);
  };
  const one = (h, a) => {
    const t = plain(h);
    if (media(h)) return seq.push({ k: 'img', h, a });
    if (!t) return seq.push({ k: 'gap' });
    if (RULE.test(t)) return seq.push({ k: 'hr' });
    const lv = known(t);
    if (lv) return seq.push({ k: lv, h, sure: true });
    if (plainOnly && !(allBold(h) && t.length <= 42 && !media(h) && !/<(a|br)\b/i.test(h))) return seq.push({ k: 'p', h, a, t });
    const link = /<a\b/i.test(h);
    if (TITLE.test(t)) return seq.push({ k: 'h2', h: h.replace(/[~～]/g, ''), sure: true });
    if (BOX.test(t)) return seq.push({ k: 'h3', h, box: true });
    if (/^[（(]\s*[A-EＡ-Ｅ]\s*[)）]/.test(t)) return seq.push({ k: 'opt', h });
    if (/^(答案|難度)\s*[（(：:]/.test(t)) return seq.push({ k: 'ans', h });
    if (/^教甄 ◆/.test(t)) return seq.push({ k: 'src', h });
    if (PCN.test(t) && t.length <= 34 && !ENDS.test(t)) return seq.push({ k: 'h3', h, cn: 'p' });
    if (CN.test(t) && t.length <= 34 && !ENDS.test(t)) return seq.push({ k: 'h2', h, cn: 'c' });
    if (!link && !/<br/i.test(h) && !want.nobold && t.length <= 42 && allBold(h) && !ENDS.test(t)) return seq.push({ k: MARK.test(t) ? 'h3' : 'h2', h, a, t, bold: true });
    const m = t.match(MARK);
    if (m && !/<br/i.test(h)) return seq.push({ k: 'item', h, n: m[0].replace(/\s/g, '').length });
    if (/^※/.test(t)) return seq.push({ k: 'remark', h });
    if (!link && /^.{2,24}[：:]$/.test(t)) return seq.push({ k: 'label', h });
    if (/^(例|例句|例如|比如)\s*[：:]/.test(t)) return seq.push({ k: 'ex', h });
    if (want.lead) h = h.replace(new RegExp(`^(\\s*(?:<[^>]+>)*\\s*)(${want.lead})`), '$1<strong>$2</strong>');
    seq.push({ k: 'p', h, a, t });
  };
  walk(parse(html.replace(/<a\b(?![^>]*\shref)[^>]*>([\s\S]*?)<\/a>/gi, '$1'), { comment: false }));
  return seq;
};

export const format = (html, { id = '', category = '', title = '' } = {}) => {
  const want = HEADS[id] || {};
  const find = (list, t) => (list || []).some((x) => (x.startsWith('/') ? new RegExp(x.slice(1, -1)).test(t) : x.endsWith('…') ? t.startsWith(x.slice(0, -1)) : t === x));
  const known = (t) => (find(want.h2, t) ? 'h2' : find(want.h3, t) ? 'h3' : find(want.label, t) ? 'label' : find(want.p, t) ? 'p' : '');
  let seq = read(html, known, category === 'tsokphin' || want.plain, want);
  // 「一、二、三」連在一起、中間沒有內容的，是清單不是小標
  const next = (i, d) => { let j = i + d; while (seq[j]?.k === 'gap') j += d; return seq[j]; };
  const list = seq.map((s, i) => s.cn && (next(i, 1)?.cn === s.cn || (next(i, -1)?.cn === s.cn && (!next(i, 1) || next(i, -1)))) );
  seq = seq.map((s, i) => (list[i] ? { k: 'item', h: s.h, n: plain(s.h).match(/^[（(]?[一二三四五六七八九十]+[)）、.．]/)[0].length } : s));
  // 粗體短句連在一起、中間沒有內容：兩句時第一句當小標，三句以上就只是粗體文字
  for (let i = 0; i < seq.length; i++) {
    if (!seq[i].bold) continue;
    let j = i; const run = [];
    while (seq[j] && (seq[j].bold || seq[j].k === 'gap')) { if (seq[j].bold) run.push(seq[j]); j++; }
    if (run.length > 1) run.forEach((s, x) => { if (run.length > 2 || x) { s.k = 'p'; } });
    i = j;
  }
  if (seq.length && !seq.some((s) => s.k === 'h2')) seq.forEach((s) => { if (s.k === 'h3') s.k = 'h2'; });
  while (seq.length && ['gap', 'hr'].includes(seq[0].k)) seq.shift();
  // 第一行又寫一次文章標題的，不重複顯示
  const bare = (x) => plain(x).replace(/[\s\u00ad"《》〈〉~～!！?？。，,、：:（）()\-—_＿]/g, '');
  if (seq.length > 1 && !want.keep && !media(seq[0].h || '') && bare(title) && bare(seq[0].h || '') === bare(title)) seq.shift();
  while (seq.length && ['gap', 'hr'].includes(seq[0].k)) seq.shift();
  while (seq.length && ['gap', 'hr'].includes(seq.at(-1).k)) seq.pop();
  // 一句一段的短句靠近排，原本空一行的地方才真正分段
  seq.forEach((s, i) => { const n = seq[i + 1]; if (s.k === 'p' && n?.k === 'p' && [s, n].every((x) => plain(x.h).length <= 44)) s.tight = true; });
  seq = seq.filter((s, i) => {
    const b = seq[i + 1], a = seq[i - 1];
    if (s.k === 'gap') return a.k === 'p' && b.k === 'p' && (category === 'tsokphin' || want.plain);
    if (s.k === 'hr') { const n = next(i, 1); return n && n.k !== 'h2' && n.k !== 'hr'; }
    return true;
  });
  const heads = seq.filter((s) => s.k === 'h2');
  const size = seq.reduce((n, s) => n + plain(s.h || '').length, 0);
  let no = 0, body = '';
  for (let i = 0; i < seq.length; i++) {
    const s = seq[i], first = !i;
    const h = s.h;
    if (s.k === 'h2' || s.k === 'h3') { const hid = s.k === 'h2' ? ` id="s${++no}"` : ''; body += `<${s.k}${hid}>${wordsHtml(h.replace(/<\/?(strong|b|span|u|font)\b[^>]*>/gi, ''))}</${s.k}>`; }
    else if (s.k === 'hr') body += '<hr>';
    else if (s.k === 'gap') body += '<p class="gap"></p>';
    else if (s.k === 'item') { const [a, b] = splitMark(h, s.n); body += `<p class="item"><span class="mk">${a}</span><span>${b}</span></p>`; }
    else if (['remark', 'label', 'ex', 'opt', 'ans', 'src'].includes(s.k)) body += `<p class="${s.k}">${h}</p>`;
    else if (s.k === 'raw') body += h;
    else if (s.tight) body += `<p class="tight">${h}</p>`;
    else body += `<p${s.a ? ' ' + s.a.trim() : ''}>${h}</p>`;
    body += '\n';
  }
  const toc = heads.length >= 4 && size > 1500
    ? `<details class="toc"><summary>這篇的段落</summary><ol>${heads.map((s, i) => `<li><a href="#s${i + 1}">${plain(s.h).replace(/^[一二三四五六七八九十0-9]{1,3}[、.．]\s*/, '').replace(/[：:]$/, '').replace(/</g, '&lt;')}</a></li>`).join('')}</ol></details>\n` : '';
  return toc + body;
};
