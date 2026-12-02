#!/usr/bin/env node
/**
 * 生成 PWA 图标（纯 Node，零依赖）：
 *   public/icon-192.png            应用图标 192
 *   public/icon-512.png            应用图标 512
 *   public/icon-512-maskable.png   可被系统裁切的满版图标（purpose: maskable）
 *   public/apple-touch-icon.png    iOS 主屏幕图标 180（满版不透明）
 *
 * 设计：品牌棕圆角方块 + 米色毛线球（波浪线缠绕），与 src/styles.css 的 brand 色一致。
 * 用法：node scripts/gen-icons.mjs
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public');

/** 与 src/styles.css 的 --color-brand-* 对应 */
const BG = [0x7c, 0x54, 0x3e]; // brand-700 圆角底
const BG_DEEP = [0x66, 0x46, 0x36]; // brand-800 底部渐层
const BALL = [0xf3, 0xeb, 0xe0]; // brand-100 毛线球
const STRAND = [0x96, 0x6a, 0x49]; // brand-600 缠绕线
const EDGE = [0x66, 0x46, 0x36]; // brand-800 球体描边

const SAMPLES = 4; // 每边采样数（4x4 = 16 次/像素，足够抗锯齿）

/** 圆角矩形有符号距离（归一化坐标，中心为 0,0） */
function sdRoundRect(px, py, half, radius) {
  const r = Math.min(radius, half);
  const qx = Math.abs(px) - half + r;
  const qy = Math.abs(py) - half + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/**
 * 采样一个点的颜色，返回 [r,g,b,a]（a 为 0/1，靠超采样做抗锯齿）
 * @param {number} u 0..1 横向
 * @param {number} v 0..1 纵向
 * @param {{ radius: number, ballScale: number }} style
 */
function sample(u, v, style) {
  const px = u - 0.5;
  const py = v - 0.5;

  // 底（满版模式 radius=0）
  if (sdRoundRect(px, py, 0.5, style.radius) > 0) return [0, 0, 0, 0];
  const bg = v > 0.62 ? mix(BG, BG_DEEP, (v - 0.62) / 0.38) : BG;

  // 毛线球
  const R = 0.27 * style.ballScale;
  const lx = (u - 0.5) / R;
  const ly = (v - 0.52) / R;
  const rr = Math.hypot(lx, ly);
  if (rr > 1) return [...bg, 1];

  // 球体描边
  if (rr > 0.93) return [...EDGE, 1];

  // 三股缠绕的波浪线
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  const phases = [0, 0.85, 1.7];
  for (let k = 0; k < 3; k++) {
    const a = angles[k];
    const u2 = lx * Math.cos(a) + ly * Math.sin(a);
    const v2 = -lx * Math.sin(a) + ly * Math.cos(a);
    const wave = 0.34 * Math.sin(2 * Math.PI * (u2 * 0.75) + phases[k]);
    if (Math.abs(v2 - wave) < 0.085) return [...STRAND, 1];
  }
  return [...BALL, 1];
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** 渲染一张 RGBA 位图 */
function render(size, style) {
  const rgba = Buffer.alloc(size * size * 4);
  const step = 1 / size;
  const sub = 1 / SAMPLES;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const [cr, cg, cb, ca] = sample(
            (x + (sx + 0.5) * sub) * step,
            (y + (sy + 0.5) * sub) * step,
            style,
          );
          r += cr;
          g += cg;
          b += cb;
          a += ca;
        }
      }
      const n = SAMPLES * SAMPLES;
      const o = (y * size + x) * 4;
      rgba[o] = Math.round(r / n);
      rgba[o + 1] = Math.round(g / n);
      rgba[o + 2] = Math.round(b / n);
      rgba[o + 3] = Math.round((a / n) * 255);
    }
  }
  return rgba;
}

/* ---------------- PNG 编码（零依赖） ---------------- */

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePNG(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // 每行前置 filter=0
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++) {
    const dst = y * (1 + size * 4);
    raw[dst] = 0;
    rgba.copy(raw, dst + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------------- 生成 ---------------- */

mkdirSync(OUT, { recursive: true });

const targets = [
  { file: 'icon-192.png', size: 192, radius: 0.22, ballScale: 1 },
  { file: 'icon-512.png', size: 512, radius: 0.22, ballScale: 1 },
  // maskable / iOS 主屏：满版底色，内容缩小留出安全区，避免被系统裁掉
  { file: 'icon-512-maskable.png', size: 512, radius: 0, ballScale: 0.82 },
  { file: 'apple-touch-icon.png', size: 180, radius: 0, ballScale: 0.82 },
];

for (const t of targets) {
  const path = join(OUT, t.file);
  writeFileSync(path, encodePNG(t.size, render(t.size, { radius: t.radius, ballScale: t.ballScale })));
  console.log(`✓ ${t.file} (${t.size}x${t.size})`);
}
