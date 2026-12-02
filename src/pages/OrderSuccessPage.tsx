import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadProfile } from '../lib/profile';

export default function OrderSuccessPage() {
  const { orderNo } = useParams();
  const [copied, setCopied] = useState(false);
  const phone = loadProfile().phone ?? '';

  async function copy() {
    if (!orderNo) return;
    try {
      await navigator.clipboard.writeText(orderNo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 剪贴板不可用时忽略
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <div className="text-6xl mb-4">🎉</div>
      <h1 className="font-display text-3xl font-bold text-brand-900">订单已提交</h1>
      <p className="mt-3 text-brand-700 leading-relaxed">
        你的付款与订单信息已提交，店主核对收款后立即安排发货，
        <br />
        可随时凭订单号查询进度。
      </p>

      <div className="mt-6 bg-white border border-brand-200 rounded-2xl p-6">
        <div className="text-sm text-brand-500 mb-1">订单号</div>
        <div className="text-2xl font-bold text-brand-800 tracking-wide">{orderNo}</div>
        <div className="mt-4 flex justify-center gap-3">
          <button
            onClick={copy}
            className="px-4 py-2 rounded-full border border-brand-300 text-sm text-brand-800 hover:bg-brand-100"
          >
            {copied ? '已复制 ✓' : '复制订单号'}
          </button>
          <Link
            to={`/lookup?orderNo=${encodeURIComponent(orderNo ?? '')}&phone=${encodeURIComponent(phone)}`}
            className="px-4 py-2 rounded-full border border-brand-300 text-sm text-brand-800 hover:bg-brand-100"
          >
            查询订单状态
          </Link>
        </div>
      </div>

      <div className="mt-6 flex justify-center gap-3">
        <Link to="/products" className="px-6 py-3 rounded-full bg-brand-700 text-white hover:bg-brand-800">
          继续逛逛
        </Link>
        <Link
          to="/"
          className="px-6 py-3 rounded-full border border-brand-300 text-brand-800 hover:bg-brand-100"
        >
          返回首页
        </Link>
      </div>
    </div>
  );
}
