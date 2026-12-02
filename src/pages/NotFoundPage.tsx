import { Link, useNavigate } from 'react-router-dom';

const LINKS = [
  { to: '/products', label: '逛全部商品' },
  { to: '/lookup', label: '查询我的订单' },
  { to: '/faq', label: '常见问题' },
];

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <div className="text-6xl mb-4">🧶</div>
      <h1 className="font-display text-3xl font-bold text-brand-900">页面不存在</h1>
      <p className="mt-3 text-brand-600">您访问的地址可能已失效，或商品已被下架。</p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="px-6 py-3 rounded-full border border-brand-300 text-brand-800 hover:bg-brand-100"
        >
          ← 返回上一页
        </button>
        <Link to="/" className="px-6 py-3 rounded-full bg-brand-700 text-white hover:bg-brand-800">
          返回首页
        </Link>
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-2">
        {LINKS.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            className="px-4 py-2 rounded-full bg-white border border-brand-200 text-sm text-brand-700 hover:bg-brand-100"
          >
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
