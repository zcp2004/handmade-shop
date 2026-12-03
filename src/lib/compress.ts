/**
 * 上传前给图片瘦身：手机拍的照片动辄 3~8MB，压缩到 1600px / 85% 后通常只有 200~400KB，
 * 页面加载和流量都明显变快。任何一步失败都原样返回，绝不影响上传。
 * @param keepFormat 保留原格式（如分享卡片图必须是 PNG/JPG，不能转成 webp）
 */
const MAX_DIM = 1600;
const QUALITY = 0.85;
/** 小于这个体积就没必要压了 */
const MIN_SIZE = 200 * 1024;

export async function compressImage(file: File, keepFormat = false): Promise<File> {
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

      // 透明图用 webp（保留透明），其余用 jpeg；keepFormat 时保持原格式；不支持则退回 png / 原文件
      const type = keepFormat
        ? file.type === 'image/png' || file.type === 'image/jpeg'
          ? file.type
          : 'image/png'
        : file.type === 'image/png'
          ? 'image/webp'
          : 'image/jpeg';
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, QUALITY));
      if (!blob || blob.size === 0) return file;
      // 压完反而更大就不换了
      if (blob.size >= file.size) return file;
      const ext = type === 'image/webp' ? 'webp' : type === 'image/png' ? 'png' : 'jpg';
      const name = file.name.replace(/\.\w+$/, '') + '.' + ext;
      return new File([blob], name, { type, lastModified: Date.now() });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return file;
  }
}
