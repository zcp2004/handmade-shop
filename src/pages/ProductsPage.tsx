import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { data } from '../lib/data';
import { sessionGet, sessionSet } from '../lib/profile';
import type { Product, Review } from '../lib/types';

const SEARCH_KEY = 'handmade_search';

type SortKey = 'default' | 'price_asc' | 'price_desc' | 'new';

const SORTS: Array<{ key: SortKey; label: string }> = [
  { key: 'default', label: '综合排序' },
  { key: 'price_asc', label: '价格从低到高' },
  { key: 'price_desc', label: '价格从高到低' },
  { key: 'new', label: '最新上架' },
];

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [ratings, setRatings] = useState<Record<string, { avg: number; count: number }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState(() => sessionGet(SEARCH_KEY));
  const [sort, setSort] = useState<SortKey>('default');
  const [params, setParams] = useSearchParams();

  const category = params.get('category') || '';

  useEffect(() => {
    Promise.all([data.listProducts(), data.listAllReviews().catch(() => [] as Review[])])
      .then(([list, reviews]) => {
        setProducts(list);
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

  const categories = useMemo(() => Array.from(new Set(products.map((p) => p.category))), [products]);
  /** 每个分类的商品数量（筛选标签上展示） */
  const catCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [products]);
  const kw = keyword.trim().toLowerCase();
  const filtered = useMemo(() => {
    let list = products;
    if (category) list = list.filter((p) => p.category === category);
    if (kw)
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(kw) ||
          p.category.toLowerCase().includes(kw) ||
          p.description.toLowerCase().includes(kw),
      );
    // 排序（默认顺序 = 店主在后台设置的“排序”值）
    if (sort === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sort === 'price_desc') list = [...list].sort((a, b) => b.price - a.price);
    else if (sort === 'new')
      list = [...list].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    return list;
  }, [products, category, kw, sort]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-brand-900">全部商品</h1>
          <p className="text-brand-600 mt-1 text-sm">共 {filtered.length} 件手作作品</p>
        </div>
        <input
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            sessionSet(SEARCH_KEY, e.target.value);
          }}
          placeholder="搜索商品名称、分类、描述…"
          className="w-full sm:w-64 px-4 py-2.5 rounded-full border border-brand-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setParams({})}
          aria-pressed={!category}
          className={`px-4 py-2 rounded-full text-sm border transition ${
            !category
              ? 'bg-brand-700 text-white border-brand-700'
              : 'bg-white border-brand-200 text-brand-700 hover:bg-brand-100'
          }`}
        >
          全部
          <span className="ml-1.5 text-xs opacity-75">{products.length}</span>
        </button>
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setParams({ category: c })}
            aria-pressed={category === c}
            className={`px-4 py-2 rounded-full text-sm border transition ${
              category === c
                ? 'bg-brand-700 text-white border-brand-700'
                : 'bg-white border-brand-200 text-brand-700 hover:bg-brand-100'
            }`}
          >
            {c}
            <span className="ml-1.5 text-xs opacity-75">{catCounts[c] ?? 0}</span>
          </button>
        ))}
        <label className="ml-auto flex items-center gap-1.5 text-sm text-brand-600">
          <span className="shrink-0">排序</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="px-3 py-1.5 rounded-full border border-brand-200 bg-white text-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-400"
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && <p className="py-16 text-center text-brand-500">商品加载中…</p>}
      {error && <p className="py-16 text-center text-red-500">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-brand-500">没有找到匹配的商品</p>
          {(category || kw) && (
            <button
              onClick={() => {
                setKeyword('');
                sessionSet(SEARCH_KEY, '');
                setParams({});
              }}
              className="mt-4 px-5 py-2 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100"
            >
              清空搜索与筛选，看全部商品
            </button>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((p) => (
          <ProductCard key={p.id} product={p} rating={ratings[p.id]} />
        ))}
      </div>
    </div>
  );
}
