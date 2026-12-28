// 標題換行：只在詞和詞之間換行，「大概」「目標」這種詞不會被切成兩行
const seg = new Intl.Segmenter('zh-Hant', { granularity: 'word' });
const KEEP = ['本土語', '小白板', '省思', '反思', '講座', '內底', '進行過', '教甄', '學期末', '師培', '台羅', '變調', '聲調', '台文', '試教', '複試', '初試', '口試', '後場', '教典', '羅馬字', '輸入法', '讀者劇場', '入校', '常考', '題型', '類型', '同音', '上榜', '課本', '北管', '南管', '布袋戲', '兩字', '用字', '本字', '詞典', '辭典', '台語', '台語課', '台語文', '台文戰線', '台江', '國小', '這篇', '怎麼', '高雄市', '四維', '母語'];
const run = (t) => {
  const list = []; let i = 0;
  while (i < t.length) {
    const k = KEEP.filter((w) => t.startsWith(w, i)).sort((a, b) => b.length - a.length)[0];
    if (k) { list.push([k, true]); i += k.length; continue; }
    let end = t.length;
    for (const w of KEEP) { const j = t.indexOf(w, i); if (j > i && j < end) end = j; }
    for (const s of seg.segment(t.slice(i, end))) list.push([s.segment, s.isWordLike]);
    i = end;
  }
  let out = '';
  list.forEach(([w, ok], n) => { const b = list[n - 1]; out += (b && ok && b[1] && !/^[的了嗎呢嘛矣ê]$/.test(w) && !(/^[\w\d]+$/.test(w) && /^[\w\d]+$/.test(b[0])) ? '<wbr>' : '') + w; });
  return out;
};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// 純文字 → 可斷行的標題
export const words = (t) => run(esc(t));
// 已經是 HTML 的標題，只處理標籤和代碼以外的文字
export const wordsHtml = (h) => h.split(/(<[^>]+>|&[#\w]+;)/).map((x, i) => (i % 2 ? x : run(x))).join('');
