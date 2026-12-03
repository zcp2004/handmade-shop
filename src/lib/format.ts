/** 图片地址：http/data/blob 原样使用；相对路径解析到站点根目录。 */
export function resolveImage(src: string): string {
  if (!src) return '';
  if (/^(https?:|data:|blob:)/.test(src)) return src;
  const base = import.meta.env.BASE_URL || '/';
  return base.replace(/\/$/, '') + '/' + src.replace(/^\//, '');
}

export function money(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  const safe = Number.isFinite(v) ? v : 0;
  return '¥' + safe.toFixed(2).replace(/\.00$/, '');
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 订单号：HW20261127-4821 */
export function generateOrderNo(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, '0');
  const date = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `HW${date}-${rand}`;
}

export function isCloud(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

/** 判断媒体地址是否为视频（按扩展名/常见后缀） */
export function isVideo(src: string): boolean {
  if (!src) return false;
  if (/^(https?:|data:)/i.test(src)) {
    const clean = src.split(/[?#]/)[0].toLowerCase();
    return /\.(mp4|webm|ogg|mov|m4v)$/.test(clean);
  }
  return /\.(mp4|webm|ogg|mov|m4v)$/.test(src.toLowerCase());
}

/** 商品的全部媒体：封面在前，其后是相册 */
export function mediaOf(product: { image?: string; gallery?: string[] }): string[] {
  const list = [product.image ?? '', ...(product.gallery ?? [])].filter(Boolean);
  return Array.from(new Set(list));
}

/** 手机号归一化：去空格/连字符，兼容 +86 / 86 国家码前缀（下单与查询用同一套规则） */
export function normPhone(p: string): string {
  const s = p.replace(/[\s-]/g, '').trim();
  if (s.startsWith('+86')) return s.slice(3);
  if (/^861[3-9]\d{9}$/.test(s)) return s.slice(2);
  return s;
}

/** 大陆手机号：11 位、1[3-9] 开头（先经 normPhone 归一化再判断） */
export function isValidCNPhone(p: string): boolean {
  return /^1[3-9]\d{9}$/.test(normPhone(p));
}

/** 邮箱格式（与注册 Edge Function 里的 EMAIL_RE 保持一致） */
export function isValidEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

/** 平均星级，如 4.8 */
export function averageRating(reviews: Array<{ rating: number }>): number {
  if (reviews.length === 0) return 0;
  return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
}
