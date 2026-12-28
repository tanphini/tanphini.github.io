// 建置後處理 public/uploads 的照片：轉正、最寬 1600、去掉拍攝地點等中繼資料。檔名不變
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp';
const D = 'dist/uploads';
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
let bad = 0;
for (const f of walk(D)) {
  const x = path.extname(f).toLowerCase(); if (!['.jpg', '.jpeg', '.png', '.webp'].includes(x)) continue;
  try {
    let im = sharp(fs.readFileSync(f)).rotate().resize({ width: 1600, height: 2000, fit: 'inside', withoutEnlargement: true });
    im = x === '.png' ? im.png() : x === '.webp' ? im.webp({ quality: 82 }) : im.jpeg({ quality: 82, mozjpeg: true });
    fs.writeFileSync(f, await im.toBuffer());
  } catch (e) { bad++; fs.rmSync(f); console.warn(`⚠ 照片無法處理，已不放上網站：${f}：${e.message}`); }
}
if (bad) console.warn(`共 ${bad} 張照片有問題`);
