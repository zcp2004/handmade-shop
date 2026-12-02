import { useState } from 'react';
import { isVideo } from '../lib/format';
import Lightbox from './Lightbox';

interface Props {
  /** 封面 + 相册（图片/视频混合） */
  items: string[];
  alt: string;
}

/** 商品媒体画廊：主区显示图片/视频，下方缩略图切换，点 ⛶ 看全屏灯箱 */
export default function MediaGallery({ items, alt }: Props) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const list = items.length > 0 ? items : [''];
  const current = list[Math.min(index, list.length - 1)];
  const video = isVideo(current);

  return (
    <div>
      <div className="rounded-3xl overflow-hidden bg-brand-100 border border-brand-200 relative aspect-square">
        {current ? (
          video ? (
            <video
              key={current}
              src={current}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full object-contain bg-black/5"
            />
          ) : (
            <img key={current} src={current} alt={alt} className="w-full h-full object-cover" />
          )
        ) : (
          <div className="w-full h-full grid place-items-center text-brand-400">暂无图片</div>
        )}

        {list.length > 1 && (
          <>
            <button
              aria-label="上一张"
              onClick={() => setIndex((i) => (i - 1 + list.length) % list.length)}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow grid place-items-center text-brand-800"
            >
              ‹
            </button>
            <button
              aria-label="下一张"
              onClick={() => setIndex((i) => (i + 1) % list.length)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow grid place-items-center text-brand-800"
            >
              ›
            </button>
          </>
        )}

        {current && (
          <button
            aria-label="全屏查看"
            onClick={() => setOpen(true)}
            className="absolute right-2 top-2 w-9 h-9 rounded-full bg-white/85 hover:bg-white shadow grid place-items-center text-brand-800 text-lg"
          >
            ⛶
          </button>
        )}
      </div>

      {open && (
        <Lightbox
          items={list}
          index={index}
          alt={alt}
          onClose={() => setOpen(false)}
          onIndexChange={setIndex}
        />
      )}

      {list.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {list.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setIndex(i)}
              className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                i === index ? 'border-brand-700' : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              {isVideo(src) ? (
                <span className="w-full h-full grid place-items-center bg-brand-200 text-lg">▶</span>
              ) : (
                <img src={src} alt="" className="w-full h-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
