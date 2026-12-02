// 为示例商品生成“多图相册”的占位图（详情图/细节图）。
// 用法：node scripts/gen-gallery.mjs
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join('public', 'products');
const products = JSON.parse(fs.readFileSync(path.join('public', 'products.json'), 'utf8'));

const variants = [
  { suffix: '-d1', label: '细节', scale: 1.6, dx: 0, dy: -18 },
  { suffix: '-d2', label: '实拍', scale: 1.1, dx: 0, dy: 6 },
];

let count = 0;
for (const p of products) {
  const file = path.basename(p.image);
  const origPath = path.join(dir, file);
  if (!fs.existsSync(origPath)) continue;
  const orig = fs.readFileSync(origPath, 'utf8');

  const stops = [...orig.matchAll(/stop-color="([^"]+)"/g)].map((m) => m[1]);
  const texts = [...orig.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((m) => m[1]);
  const emoji = texts[0] ?? '🧶';
  const name = p.name;
  const [c1 = '#f3e3cd', c2 = '#d8b98d'] = stops;
  const fg = texts.length > 1 ? '#5a4636' : '#5a4636';

  const gallery = [];
  for (const v of variants) {
    const out = file.replace(/\.svg$/, `${v.suffix}.svg`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#g)"/>
  <circle cx="${200 + v.dx}" cy="${130 + v.dy}" r="${70 * v.scale}" fill="#ffffff" opacity="0.35"/>
  <text x="${200 + v.dx}" y="${145 + v.dy}" font-size="${Math.round(70 * v.scale)}" text-anchor="middle">${emoji}</text>
  <text x="200" y="255" font-size="20" text-anchor="middle" fill="${fg}" font-family="sans-serif">${v.label}图 · ${name}</text>
</svg>
`;
    fs.writeFileSync(path.join(dir, out), svg, 'utf8');
    gallery.push(`products/${out}`);
    count++;
  }
  p.gallery = gallery;
}

fs.writeFileSync(path.join('public', 'products.json'), JSON.stringify(products, null, 2) + '\n', 'utf8');
console.log(`generated ${count} gallery images for ${products.length} products`);
