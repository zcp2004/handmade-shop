import { useEffect, useMemo, useState } from 'react';
import { data } from '../lib/data';
import { averageRating, formatDate, isVideo, resolveImage } from '../lib/format';
import type { Review } from '../lib/types';
import Lightbox from './Lightbox';

interface Props {
  productId: string;
  productName: string;
}

const MAX_MEDIA = 6;

function Stars({ value, size = 'text-base' }: { value: number; size?: string }) {
  return (
    <span className={`${size} text-amber-500 leading-none`} aria-label={`${value} 星`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= Math.round(value) ? '' : 'text-brand-200'}>
          ★
        </span>
      ))}
    </span>
  );
}

/** 评价附带的图片/视频：点击进入全屏灯箱 */
function ReviewMedia({ media, onOpen }: { media: string[]; onOpen: (i: number) => void }) {
  if (!media || media.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {media.map((src, i) => (
        <button
          key={src + i}
          type="button"
          onClick={() => onOpen(i)}
          aria-label={`查看第 ${i + 1} 个${isVideo(src) ? '视频' : '图片'}`}
          className="relative"
        >
          {isVideo(src) ? (
            <>
              <video
                src={resolveImage(src)}
                preload="metadata"
                muted
                className="w-40 max-h-40 object-cover rounded-xl bg-black/5 border border-brand-100"
              />
              <span className="absolute inset-0 grid place-items-center text-white text-2xl drop-shadow pointer-events-none">
                ▶
              </span>
            </>
          ) : (
            <img
              src={resolveImage(src)}
              alt=""
              className="w-20 h-20 object-cover rounded-xl border border-brand-100 hover:opacity-80"
            />
          )}
        </button>
      ))}
    </div>
  );
}

/** 商品评价区：评分概览 + 评价列表 + 全员评价表单（支持晒图/晒视频） */
export default function ReviewSection({ productId, productName }: Props) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ nickname: '', rating: 5, content: '' });
  const [media, setMedia] = useState<string[]>([]);
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  /** 正在全屏查看的评价媒体（列表 + 下标） */
  const [lightbox, setLightbox] = useState<{ list: string[]; i: number } | null>(null);

  useEffect(() => {
    data
      .listReviews(productId)
      .then(setReviews)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [productId]);

  const avg = useMemo(() => averageRating(reviews), [reviews]);

  async function pickMedia(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError('');
    const room = MAX_MEDIA - media.length;
    if (room <= 0) return setError(`最多上传 ${MAX_MEDIA} 个图片/视频`);
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files).slice(0, room)) {
        urls.push(await data.uploadReviewMedia(f));
      }
      setMedia((prev) => [...prev, ...urls]);
    } catch (e) {
      setError(e instanceof Error ? e.message : '上传失败');
    } finally {
      setUploading(false);
      const input = document.getElementById('review-media-input') as HTMLInputElement | null;
      if (input) input.value = '';
    }
  }

  function addMediaUrl() {
    const url = mediaUrl.trim();
    if (!url) return;
    if (media.length >= MAX_MEDIA) return setError(`最多上传 ${MAX_MEDIA} 个图片/视频`);
    setMedia((prev) => [...prev, url]);
    setMediaUrl('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.content.trim()) return setError('请写点评价内容');
    if (form.content.trim().length > 1000) return setError('评价内容最多 1000 字');

    setSubmitting(true);
    try {
      const created = await data.addReview({
        product_id: productId,
        nickname: form.nickname.trim() || '匿名',
        rating: form.rating,
        content: form.content.trim(),
        media,
      });
      setReviews((prev) => [created, ...prev]);
      setForm({ nickname: form.nickname, rating: 5, content: '' });
      setMedia([]);
      setDone(true);
      setTimeout(() => setDone(false), 4000);
      // 滚动到刚发布的评价
      setTimeout(
        () =>
          document.getElementById('review-first')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        80,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  }

  const field =
    'w-full px-3 py-2 rounded-xl border border-brand-300 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 text-sm';

  return (
    <section id="reviews" className="mt-10 border-t border-brand-200 pt-8">
      <div className="flex flex-wrap items-end gap-4 mb-5">
        <h2 className="font-display text-2xl font-bold text-brand-900">用户评价</h2>
        {reviews.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-brand-600">
            <Stars value={avg} />
            <b className="text-brand-800">{avg.toFixed(1)}</b>
            <span>（{reviews.length} 条评价）</span>
          </div>
        )}
        <span className="ml-auto text-sm text-brand-500">欢迎分享你的真实感受，可晒图晒视频</span>
      </div>

      {error && <p className="text-sm text-red-500 mb-3">{error}</p>}

      {/* 发表评价 */}
      <form onSubmit={submit} className="bg-white border border-brand-200 rounded-2xl p-4 mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="text-sm">
            <span className="text-brand-700 mr-2">昵称（选填，默认匿名）</span>
            <input
              className="w-40 px-3 py-2 rounded-xl border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400 text-sm"
              value={form.nickname}
              onChange={(e) => setForm({ ...form, nickname: e.target.value })}
              placeholder="如：小陶"
              maxLength={20}
            />
          </label>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-brand-700">评分</span>
            <span className="flex gap-1 text-xl leading-none">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setForm({ ...form, rating: i })}
                  className={`transition ${i <= form.rating ? 'text-amber-500' : 'text-brand-200 hover:text-amber-300'}`}
                  aria-label={`${i} 星`}
                >
                  ★
                </button>
              ))}
            </span>
            <span className="text-brand-500">{form.rating}.0 分</span>
          </div>
        </div>

        <textarea
          className={field}
          rows={3}
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          placeholder={`说说「${productName}」的做工、手感、使用体验…`}
          maxLength={1000}
        />
        <div className="-mt-2 flex justify-between text-xs">
          <span className="text-brand-400">说点真实的感受，能帮到其他买家</span>
          <span className={form.content.length > 900 ? 'text-red-500' : 'text-brand-400'}>
            {form.content.length}/1000
          </span>
        </div>

        {/* 晒图 / 晒视频 */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="review-media-input"
              type="file"
              accept="image/*,video/*"
              multiple
              className="sr-only"
              aria-label="上传图片或视频"
              onChange={(e) => pickMedia(e.target.files)}
            />
            <button
              type="button"
              disabled={uploading || media.length >= MAX_MEDIA}
              onClick={() => document.getElementById('review-media-input')?.click()}
              className="px-3 py-1.5 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100 disabled:opacity-40"
            >
              {uploading ? '上传中…' : '＋ 上传图片/视频'}
            </button>
            <input
              className="w-52 px-3 py-1.5 rounded-full border border-brand-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="或粘贴图片/视频网址"
            />
            <button
              type="button"
              onClick={addMediaUrl}
              className="px-3 py-1.5 rounded-full bg-brand-100 text-sm text-brand-800 hover:bg-brand-200"
            >
              添加
            </button>
            <span className="text-xs text-brand-400">
              {media.length}/{MAX_MEDIA}
            </span>
          </div>

          {media.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {media.map((src, i) => (
                <span key={src + i} className="relative inline-block">
                  {isVideo(src) ? (
                    <span className="w-16 h-16 rounded-lg bg-brand-200 grid place-items-center text-brand-700">
                      ▶
                    </span>
                  ) : (
                    <img
                      src={resolveImage(src)}
                      alt=""
                      className="w-16 h-16 rounded-lg object-cover bg-brand-100"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setMedia((prev) => prev.filter((_, j) => j !== i))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-xs leading-none"
                    aria-label="移除"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-brand-400">评价公开显示，所有访客可见</span>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-full bg-brand-700 text-white text-sm hover:bg-brand-800 disabled:opacity-50"
          >
            {submitting ? '提交中…' : done ? '已发布 ✓' : '发布评价'}
          </button>
        </div>
      </form>

      {/* 评价列表 */}
      {loading && <p className="text-sm text-brand-500">评价加载中…</p>}
      {!loading && reviews.length === 0 && !error && (
        <p className="text-sm text-brand-500 bg-white border border-dashed border-brand-300 rounded-2xl p-5 text-center">
          还没有评价，来当第一位分享者吧。
        </p>
      )}

      <div className="space-y-3">
        {reviews.map((r, i) => (
          <div
            key={r.id}
            id={i === 0 ? 'review-first' : undefined}
            className="bg-white border border-brand-200 rounded-2xl p-4"
          >
            <div className="flex items-center gap-3 flex-wrap">
              <span className="w-8 h-8 rounded-full bg-brand-200 text-brand-800 grid place-items-center text-sm font-bold">
                {r.nickname.slice(0, 1)}
              </span>
              <span className="font-medium text-brand-900 text-sm">{r.nickname}</span>
              <Stars value={r.rating} />
              <span className="text-xs text-brand-400 ml-auto">{formatDate(r.created_at)}</span>
            </div>
            <p className="mt-2 text-sm text-brand-700 leading-relaxed whitespace-pre-wrap">{r.content}</p>
            {(r.reply ?? '') !== '' && (
              <div className="mt-3 ml-4 pl-3 border-l-2 border-brand-300 bg-brand-50 rounded-r-xl px-3 py-2">
                <div className="text-xs font-semibold text-brand-700 mb-0.5">🏪 店主回复</div>
                <p className="text-sm text-brand-700 leading-relaxed whitespace-pre-wrap">{r.reply}</p>
              </div>
            )}
            <ReviewMedia media={r.media ?? []} onOpen={(i) => setLightbox({ list: r.media ?? [], i })} />
          </div>
        ))}
      </div>

      {lightbox && (
        <Lightbox
          items={lightbox.list}
          index={lightbox.i}
          alt={`${productName} 评价晒图`}
          onClose={() => setLightbox(null)}
          onIndexChange={(i) => setLightbox((prev) => (prev ? { ...prev, i } : prev))}
        />
      )}
    </section>
  );
}
