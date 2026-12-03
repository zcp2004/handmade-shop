import { useEffect, useState } from 'react';
import { data } from '../lib/data';
import { formatDate, isVideo, resolveImage } from '../lib/format';
import { useToast } from '../lib/toast';
import type { Product, Review } from '../lib/types';

function Stars({ value }: { value: number }) {
  return (
    <span className="text-amber-500 leading-none" aria-label={`${value} 星`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= Math.round(value) ? '' : 'text-brand-200'}>
          ★
        </span>
      ))}
    </span>
  );
}

/** 评价管理：查看、筛选、删除用户评价，回复评价 */
export default function AdminReviews() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  /** 正在回复的评价 id + 草稿内容 */
  const [replying, setReplying] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    const load = async () => {
      try {
        const [prods, all] = await Promise.all([data.listAllProducts(), data.listAllReviews()]);
        setProducts(prods);
        setReviews(all);
      } catch (e) {
        setError(e instanceof Error ? e.message : '加载失败');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const nameOf = (id: string) => products.find((p) => p.id === id)?.name ?? '（商品已删除）';
  const list = filter ? reviews.filter((r) => r.product_id === filter) : reviews;

  async function remove(r: Review) {
    if (!confirm('确定删除这条评价？')) return;
    try {
      await data.deleteReview(r.id);
      setReviews((prev) => prev.filter((x) => x.id !== r.id));
      toast('评价已删除');
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败');
    }
  }

  /** 保存/清除店主回复（传空 = 清除） */
  async function saveReply(r: Review, text: string) {
    setBusy(true);
    setError('');
    try {
      const reply = text.trim();
      await data.updateReviewReply(r.id, reply);
      setReviews((prev) => prev.map((x) => (x.id === r.id ? { ...x, reply } : x)));
      setReplying(null);
      toast(reply ? '回复已发布' : '已清除回复');
    } catch (e) {
      setError(e instanceof Error ? e.message : '回复失败');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-brand-500">评价加载中…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <p className="text-sm text-brand-600">共 {reviews.length} 条评价</p>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-1.5 rounded-full border border-brand-300 text-sm bg-white text-brand-700"
        >
          <option value="">全部商品</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {list.length === 0 && <p className="py-10 text-center text-brand-500">暂无评价</p>}

      <div className="space-y-3">
        {list.map((r) => (
          <div key={r.id} className="bg-white border border-brand-200 rounded-2xl p-4">
            <div className="flex items-center gap-3 flex-wrap text-sm">
              <span className="w-8 h-8 rounded-full bg-brand-200 text-brand-800 grid place-items-center font-bold">
                {r.nickname.slice(0, 1)}
              </span>
              <span className="font-medium text-brand-900">{r.nickname}</span>
              <Stars value={r.rating} />
              <span className="text-brand-500">→ {nameOf(r.product_id)}</span>
              <span className="text-xs text-brand-400 ml-auto">{formatDate(r.created_at)}</span>
            </div>
            <p className="mt-2 text-sm text-brand-700 leading-relaxed whitespace-pre-wrap">{r.content}</p>
            {(r.media ?? []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {(r.media ?? []).map((src, i) =>
                  isVideo(src) ? (
                    <video
                      key={src + i}
                      src={resolveImage(src)}
                      controls
                      preload="metadata"
                      className="w-32 max-h-32 rounded-lg bg-black/5 border border-brand-100"
                    />
                  ) : (
                    <a key={src + i} href={resolveImage(src)} target="_blank" rel="noreferrer">
                      <img
                        src={resolveImage(src)}
                        alt=""
                        className="w-16 h-16 object-cover rounded-lg border border-brand-100 hover:opacity-80"
                      />
                    </a>
                  ),
                )}
              </div>
            )}
            {(r.reply ?? '') !== '' && (
              <div className="mt-3 ml-3 pl-3 border-l-2 border-brand-300 bg-brand-50 rounded-r-xl px-3 py-2">
                <div className="text-xs font-semibold text-brand-700 mb-0.5">🏪 店主回复</div>
                <p className="text-sm text-brand-700 leading-relaxed whitespace-pre-wrap">{r.reply}</p>
              </div>
            )}

            {replying?.id === r.id ? (
              <div className="mt-3 space-y-2">
                <textarea
                  autoFocus
                  rows={3}
                  value={replying.text}
                  onChange={(e) => setReplying({ ...replying, text: e.target.value })}
                  maxLength={500}
                  placeholder="回复顾客，展示在评价下方（留空并保存 = 清除回复）…"
                  className="w-full px-3 py-2 rounded-xl border border-brand-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 leading-relaxed"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => saveReply(r, replying.text)}
                    disabled={busy}
                    className="px-4 py-1.5 rounded-full bg-brand-700 text-white text-xs hover:bg-brand-800 disabled:opacity-50"
                  >
                    {busy ? '保存中…' : '发布回复'}
                  </button>
                  <button
                    onClick={() => setReplying(null)}
                    className="px-4 py-1.5 rounded-full border border-brand-300 text-xs text-brand-700 hover:bg-brand-100"
                  >
                    取消
                  </button>
                  <span className="ml-auto text-xs text-brand-400">{replying.text.length}/500</span>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex justify-end gap-2">
                <button
                  onClick={() => setReplying({ id: r.id, text: r.reply ?? '' })}
                  className="text-xs px-3 py-1 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100"
                >
                  {(r.reply ?? '') !== '' ? '编辑回复' : '回复'}
                </button>
                <button
                  onClick={() => remove(r)}
                  className="text-xs px-3 py-1 rounded-full border border-red-200 text-red-500 hover:bg-red-50"
                >
                  删除
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
