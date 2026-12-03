/**
 * 上传前给图片瘦身：手机拍的照片动辄 3~8MB，压缩到 1600px / 85% 后通常只有 200~400KB，
 * 页面加载和流量都明显变快。任何一步失败都原样返回，绝不影响上传。
 */
const MAX_DIM = 1600;
const QUALITY = 0.85;
/** 小于这个体积就没必要压了 */
const MIN_SIZE = 200 * 1024;

export async function compressImage(file: File): Promise<File> {
  // 只处理图片；视频、GIF（会丢动画）、非图片文件原样返回
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.size < MIN_SIZE) {
    return file;
  }
  try {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode failed'));
        el.src = url;
      });
      // 超大图（如 8000px）按比例缩小，普通尺寸不动
      const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      if (scale === 1 && file.size < MIN_SIZE * 2) return file;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, width, height);

      // 透明图用 webp（保留透明），其余用 jpeg；不支持则退回原文件
      const type = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
      if (!blob || blob.size === 0) return file;
      // 压完反而更大就不换了
      if (blob.size >= file.size) return file;
      const ext = type === 'image/webp' ? 'webp' : 'jpg';
      const name = file.name.replace(/\.\w+$/, '') + '.' + ext;
      return new File([blob], name, { type, lastModified: Date.now() });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return file;
  }
}

/**
 * 分享卡片图专用：微信/QQ 要求小图（建议 300KB 内），而手机拍的照片常有 3~8MB，
 * 且 PNG 照片怎么压都压不下去。统一转成「最长边 800px、质量 85%」的 JPEG，一次解决格式与体积。
 * 任何一步失败都原样返回，绝不影响上传。
 */
export async function compressShareImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  try {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode failed'));
        el.src = url;
      });
      // 尺寸读不出来的图（如无固有尺寸的 SVG）不硬转，原样返回
      if (!img.naturalWidth || !img.naturalHeight) return file;
      const scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
      const width = Math.max(1, Math.round(img.naturalWidth * scale));
      const height = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      // JPEG 不支持透明：先铺白底，避免透明区域变黑
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      if (!blob || blob.size === 0) return file;
      // 转完反而更大（本来就很小的图）就保留原样
      if (blob.size >= file.size) return file;
      const name = file.name.replace(/\.\w+$/, '') + '.jpg';
      return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return file;
  }
}
