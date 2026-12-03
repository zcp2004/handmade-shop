import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { data } from '../lib/data';
import { resolveImage } from '../lib/format';
import type { Product } from '../lib/types';

const STEPS = [
  { title: '挑选商品', desc: '浏览手作商品，加入购物车' },
  { title: '填写信息', desc: '留下收货人、电话与地址' },
  { title: '扫码付款', desc: '微信/支付宝扫描店铺收款码支付' },
  { title: '提交发货', desc: '付款后提交订单，店主核对收款当天发出' },
];

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [catCounts, setCatCounts] = useState<Array<{ name: string; count: number }>>([]);
  const [ratings, setRatings] = useState<Record<string, { avg: number; count: number }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([data.listProducts(), data.listAllReviews().catch(() => [])])
      .then(([list, reviews]) => {
        setProducts(list.filter((p) => p.featured || p.stock > 0).slice(0, 8));
        // 分类入口按全部商品统计（展示位只取前 8 件）
        const cats: Record<string, number> = {};
        for (const p of list) if (p.category) cats[p.category] = (cats[p.category] ?? 0) + 1;
        setCatCounts(Object.entries(cats).map(([name, count]) => ({ name, count })));
        const map: Record<string, { avg: number; count: number }> = {};
        for (const r of reviews) {
          const m = (map[r.product_id] ??= { avg: 0, count: 0 });
          m.avg += r.rating;
          m.count += 1;
        }
        for (const k of Object.keys(map)) map[k].avg = map[k].avg / map[k].count;
        setRatings(map);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-100 via-brand-50 to-white">
        <div className="max-w-6xl mx-auto px-4 py-16 sm:py-24 grid gap-8 lg:grid-cols-2 items-center">
          <div>
            <p className="text-brand-600 tracking-widest text-sm mb-3">HANDMADE · 原创手作</p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-brand-900 leading-tight">
              慢工出细活
              <br />
              把手作的温度带回家
            </h1>
            <p className="mt-4 text-brand-700 leading-relaxed max-w-lg">
              编织、陶艺、木作、皮具、刺绣……每一件作品都由手工完成，独一无二。支持定制，下单后店主与您确认细节。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="px-6 py-3 rounded-full bg-brand-700 text-white hover:bg-brand-800 transition shadow-sm"
              >
                逛逛全部商品
              </Link>
              <Link
                to="/lookup"
                className="px-6 py-3 rounded-full border border-brand-300 text-brand-800 hover:bg-brand-100 transition"
              >
                查询我的订单
              </Link>
              <Link
                to="/faq"
                className="px-6 py-3 rounded-full border border-brand-300 text-brand-800 hover:bg-brand-100 transition"
              >
                常见问题
              </Link>
            </div>
            <p className="mt-4 text-sm text-brand-500">
              关于付款、发货有疑问？
              <Link to="/faq" className="text-brand-700 underline">
                先看常见问题
              </Link>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {products.slice(0, 4).map((p) => (
              <Link
                key={p.id}
                to={`/products/${p.id}`}
                className="rounded-2xl overflow-hidden aspect-square bg-brand-100 border border-brand-200"
              >
                <img
                  src={resolveImage(p.image)}
                  alt={p.name}
                  className="w-full h-full object-cover hover:scale-105 transition"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 精选商品 */}
      <section className="max-w-6xl mx-auto px-4 py-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-brand-900">精选手作</h2>
            <p className="text-sm text-brand-600 mt-1">店主推荐的人气作品</p>
          </div>
          <Link to="/products" className="text-sm text-brand-700 hover:underline shrink-0">
            查看全部 →
          </Link>
        </div>

        {loading && <p className="text-brand-500 py-10 text-center">商品加载中…</p>}
        {error && <p className="text-red-500 py-10 text-center">{error}</p>}
        {!loading && !error && products.length === 0 && (
          <div className="text-center py-14 text-brand-500">
            暂无商品，店主可在
            <Link to="/admin" className="text-brand-700 underline">
              管理后台
            </Link>
            添加。
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} rating={ratings[p.id]} />
          ))}
        </div>

        {catCounts.length > 0 && (
          <div className="mt-10 border-t border-brand-100 pt-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-brand-900">按分类逛逛</h3>
              <Link to="/products" className="text-sm text-brand-600 hover:underline">
                全部商品 →
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {catCounts.map(({ name, count }) => (
                <Link
                  key={name}
                  to={`/products?category=${encodeURIComponent(name)}`}
                  className="px-4 py-2 rounded-full bg-white border border-brand-200 text-sm text-brand-700 hover:bg-brand-100"
                >
                  {name}
                  <span className="ml-1.5 text-xs text-brand-400">{count}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 下单流程 */}
      <section className="bg-white border-y border-brand-200">
        <div className="max-w-6xl mx-auto px-4 py-14">
          <h2 className="font-display text-2xl font-bold text-brand-900 mb-8 text-center">下单流程</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative bg-brand-50 rounded-2xl p-5 border border-brand-200">
                <div className="w-8 h-8 rounded-full bg-brand-700 text-white grid place-items-center font-bold mb-3">
                  {i + 1}
                </div>
                <div className="font-semibold text-brand-900">{s.title}</div>
                <p className="text-sm text-brand-600 mt-1 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
