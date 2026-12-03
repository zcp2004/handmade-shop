import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import MediaGallery from '../components/MediaGallery';
import ReviewSection from '../components/ReviewSection';
import { useCart } from '../lib/cart';
import { data } from '../lib/data';
import { mediaOf, money, resolveImage } from '../lib/format';
import { useToast } from '../lib/toast';
import type { Product } from '../lib/types';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const toast = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [rating, setRating] = useState({ avg: 0, count: 0 });
  const [qty, setQty] = useState(1);
  /** 所选规格名（单规格商品为 undefined） */
  const [variant, setVariant] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    Promise.all([data.listProducts(), data.listAllReviews().catch(() => [])])
      .then(([list, reviews]) => {
        const p = list.find((x) => x.id === id) ?? null;
        setProduct(p);
        // 多规格商品默认选中第一个规格
        if (p && (p.variants ?? []).length > 0) setVariant(p.variants![0].name);
        const mine = reviews.filter((r) => r.product_id === id);
        if (mine.length > 0)
          setRating({
            avg: mine.reduce((s, r) => s + r.rating, 0) / mine.length,
            count: mine.length,
          });
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p className="py-20 text-center text-brand-500">加载中…</p>;
  if (error) return <p className="py-20 text-center text-red-500">{error}</p>;
  if (!product)
    return (
      <div className="py-20 text-center">
        <p className="text-brand-600 mb-4">没有找到这件商品，可能已下架。</p>
        <Link to="/products" className="text-brand-700 underline">
          返回全部商品
        </Link>
      </div>
    );

  const soldOut = product.stock <= 0;
  const max = Math.max(product.stock, 0);
  const variants = product.variants ?? [];
  const hasVariants = variants.length > 0;
  const price = hasVariants
    ? Number(variants.find((v) => v.name === variant)?.price ?? variants[0].price)
    : Number(product.price);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <button onClick={() => navigate(-1)} className="text-sm text-brand-600 hover:text-brand-800 mb-4">
        ← 返回
      </button>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <MediaGallery items={mediaOf(product).map((src) => resolveImage(src))} alt={product.name} />
        </div>

        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            {product.category && (
              <Link
                to={`/products?category=${encodeURIComponent(product.category)}`}
                className="text-xs px-2 py-1 rounded-full bg-brand-100 text-brand-700 hover:bg-brand-200"
              >
                {product.category}
              </Link>
            )}
            {product.featured && (
              <span className="text-xs px-2 py-1 rounded-full bg-red-100 text-red-600">精选</span>
            )}
          </div>
          <h1 className="font-display text-3xl font-bold text-brand-900 mt-3">{product.name}</h1>
          <div className="text-3xl font-bold text-brand-800 mt-4">{money(price)}</div>
          <div className={`mt-2 text-sm ${soldOut ? 'text-red-500' : 'text-brand-500'}`}>
            {soldOut ? '已售罄' : `库存 ${product.stock} 件`}
            {rating.count > 0 && (
              <span className="ml-3 text-amber-500">
                ★ {rating.avg.toFixed(1)}
                <span className="text-brand-400"> · {rating.count} 条评价</span>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="ml-1 text-brand-500 underline underline-offset-2 hover:text-brand-700"
                >
                  查看 ↓
                </button>
              </span>
            )}
          </div>

          <p className="mt-5 leading-relaxed text-brand-700 whitespace-pre-wrap">{product.description}</p>

          {/* 多规格选择 */}
          {hasVariants && (
            <div className="mt-5">
              <div className="text-sm text-brand-700 mb-2">选择规格</div>
              <div className="flex flex-wrap gap-2">
                {variants.map((v) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => setVariant(v.name)}
                    aria-pressed={variant === v.name}
                    className={`px-4 py-2 rounded-full text-sm border transition ${
                      variant === v.name
                        ? 'bg-brand-700 text-white border-brand-700'
                        : 'bg-white border-brand-300 text-brand-700 hover:bg-brand-100'
                    }`}
                  >
                    {v.name}
                    <span className={variant === v.name ? 'ml-1.5 opacity-80' : 'ml-1.5 text-brand-500'}>
                      {money(v.price)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center gap-4">
            <div className="flex items-center border border-brand-300 rounded-full overflow-hidden">
              <button
                className="px-4 py-2 text-lg disabled:opacity-30 hover:bg-brand-100"
                disabled={qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <span className="w-10 text-center">{qty}</span>
              <button
                className="px-4 py-2 text-lg disabled:opacity-30 hover:bg-brand-100"
                disabled={qty >= max}
                onClick={() => setQty((q) => Math.min(max, q + 1))}
              >
                ＋
              </button>
            </div>
            <span className="text-sm text-brand-500">小计 {money(price * qty)}</span>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              disabled={soldOut}
              onClick={() => {
                add(product, qty, variant);
                navigate('/checkout');
              }}
              className="px-6 py-4 rounded-full bg-brand-700 text-white text-base hover:bg-brand-800 disabled:opacity-40 transition"
            >
              立即购买
            </button>
            <button
              disabled={soldOut}
              onClick={() => {
                add(product, qty, variant);
                toast(`已加入购物车：${product.name}${variant ? `（${variant}）` : ''} × ${qty}`);
              }}
              className="px-6 py-4 rounded-full border border-brand-300 text-brand-800 text-base hover:bg-brand-100 disabled:opacity-40 transition"
            >
              加入购物车
            </button>
          </div>

          <div className="mt-8 text-sm text-brand-600 space-y-1 border-t border-brand-200 pt-5">
            <p>· 手工制作，每件略有差异，图片仅供参考。</p>
            <p>· 先扫码付款再提交订单，店主核对收款后当天/次日发货。</p>
            <p>· 支持定制与刻字，请在订单备注中说明。</p>
          </div>
        </div>
      </div>

      <ReviewSection productId={product.id} productName={product.name} />
    </div>
  );
}
