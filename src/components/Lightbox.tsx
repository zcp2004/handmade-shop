import { useEffect, useRef } from 'react';
import { isVideo, resolveImage } from '../lib/format';

interface Props {
  /** 媒体列表（图片/视频混合） */
  items: string[];
  /** 当前下标 */
  index: number;
  onClose: () => void;
  onIndexChange: (i: number) => void;
  alt?: string;
}

/**
 * 全屏灯箱：点开大图/视频，左右切换、键盘与手势控制。
 * 用于商品相册和评价晒图。
 */
export default function Lightbox({ items, index, onClose, onIndexChange, alt = '' }: Props) {
  const count = items.length;
  const i = Math.min(Math.max(index, 0), Math.max(count - 1, 0));
  const current = items[i];
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onIndexChange((i + 1) % count);
      else if (e.key === 'ArrowLeft') onIndexChange((i - 1 + count) % count);
    }
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [i, count, onClose, onIndexChange]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={alt || '媒体查看'}
      onClick={onClose}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (dx < -50) onIndexChange((i + 1) % count);
        else if (dx > 50) onIndexChange((i - 1 + count) % count);
      }}
    >
      {/* 计数 */}
      {count > 1 && (
        <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/15 text-white text-sm">
          {i + 1} / {count}
        </div>
      )}

      {/* 关闭 */}
      <button
        type="button"
        onClick={onClose}
        aria-label="关闭"
        className="absolute top-3 right-3 w-10 h-10 rounded-full bg-white/15 text-white text-xl leading-none hover:bg-white/30"
      >
        ×
      </button>

      {/* 上一张 / 下一张 */}
      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="上一张"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((i - 1 + count) % count);
            }}
            className="absolute left-2 sm:left-4 w-11 h-11 rounded-full bg-white/15 text-white text-2xl leading-none hover:bg-white/30"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="下一张"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange((i + 1) % count);
            }}
            className="absolute right-2 sm:right-4 w-11 h-11 rounded-full bg-white/15 text-white text-2xl leading-none hover:bg-white/30"
          >
            ›
          </button>
        </>
      )}

      {/* 内容（点内容本身不关闭，方便看视频） */}
      <div
        className="max-w-full max-h-full"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
      >
        {isVideo(current) ? (
          <video
            key={current}
            src={resolveImage(current)}
            controls
            autoPlay
            playsInline
            className="max-w-[92vw] max-h-[85vh] rounded-xl"
          />
        ) : (
          <img
            key={current}
            src={resolveImage(current)}
            alt={alt}
            className="max-w-[92vw] max-h-[85vh] object-contain rounded-xl"
          />
        )}
      </div>
    </div>
  );
}
