import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { data } from '../lib/data';
import { formatDate, money, normPhone } from '../lib/format';
import { listMyOrders } from '../lib/myOrders';
import { PAY_METHOD_LABEL, type Order } from '../lib/types';

export default function LookupPage() {
  const [orderNo, setOrderNo] = useState('');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [params] = useSearchParams();
  const autoRef = useRef(false);
  const [mine] = useState(() => listMyOrders());

  const field =
    'w-full px-4 py-2.5 rounded-xl border border-brand-300 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400';

  async function runSearch(no: string, tel: string) {
    setError('');
    setOrder(null);
    setSearched(true);
    setLoading(true);
    try {
      const found = await data.lookupOrder(no, normPhone(tel));
      setOrder(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : '查询失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  }

  function search(e: React.FormEvent) {
    e.preventDefault();
    void runSearch(orderNo, phone);
  }

  // 从下单成功页跳转过来时，自动带入订单号并查询
  useEffect(() => {
    if (autoRef.current) return;
    const no = params.get('orderNo');
    const tel = params.get('phone');
    if (no && tel) {
      autoRef.current = true;
      setOrderNo(no);
      setPhone(tel);
      void runSearch(no, tel);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="font-display text-3xl font-bold text-brand-900">订单查询</h1>
      <p className="text-brand-600 mt-2 text-sm">输入订单号与下单手机号，查看订单当前状态。</p>

      <form onSubmit={search} className="mt-6 bg-white border border-brand-200 rounded-2xl p-5 space-y-4">
        <label className="block text-sm">
          <span className="text-brand-700">订单号（不区分大小写）</span>
          <input
            className={field + ' mt-1'}
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            placeholder="例如 HW20261127-4821"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
        </label>
        <label className="block text-sm">
          <span className="text-brand-700">下单手机号</span>
          <input
            className={field + ' mt-1'}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            autoComplete="tel"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-full bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-50 transition"
        >
          {loading ? '查询中…' : '查询订单'}
        </button>
      </form>

      {/* 最近订单（本机下单记录，一键查询） */}
      {!order && mine.length > 0 && (
        <div className="mt-6">
          <div className="text-sm text-brand-600 mb-2">📌 你在本机的最近订单，点击直接查看：</div>
          <div className="flex flex-wrap gap-2">
            {mine.map((m) => (
              <button
                key={m.order_no}
                onClick={() => {
                  setOrderNo(m.order_no);
                  setPhone(m.phone);
                  void runSearch(m.order_no, m.phone);
                }}
                className="px-3 py-1.5 rounded-full bg-white border border-brand-200 text-sm text-brand-700 hover:bg-brand-100"
              >
                {m.order_no} · {money(m.total)} · {formatDate(m.created_at).slice(0, 10)}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="mt-4 text-red-500 text-sm">{error}</p>}

      {searched && !loading && !order && !error && (
        <div className="mt-6 bg-white border border-dashed border-brand-300 rounded-2xl p-6 text-center text-brand-600">
          没有找到匹配的订单，请核对订单号与手机号。
        </div>
      )}

      {order && (
        <div className="mt-6 bg-white border border-brand-200 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-brand-500">订单号</div>
              <div className="font-bold text-brand-900">{order.order_no}</div>
            </div>
            <StatusBadge status={order.status} />
          </div>
          <div className="text-sm text-brand-500 mt-2">下单时间：{formatDate(order.created_at)}</div>

          <div className="mt-4 border-t border-brand-100 pt-4 space-y-2">
            {order.items.map((it, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span className="text-brand-700">
                  {it.name}
                  {it.variant ? `（${it.variant}）` : ''} × {it.quantity}
                </span>
                <span className="text-brand-800">{money(it.price * it.quantity)}</span>
              </div>
            ))}
            <div className="flex justify-between font-semibold border-t border-brand-100 pt-2">
              <span>合计</span>
              <span className="text-brand-800">{money(order.total)}</span>
            </div>
          </div>

          <div className="mt-4 text-sm text-brand-600 space-y-1">
            <p>
              收货人：{order.customer_name} · {order.phone}
            </p>
            <p>地址：{order.address}</p>
            {order.pay_method && (
              <p className="text-brand-800">
                付款方式：{PAY_METHOD_LABEL[order.pay_method]}
                {order.pay_note ? ` · 留言：${order.pay_note}` : ''}
              </p>
            )}
            {order.note && <p>备注：{order.note}</p>}
          </div>

          {(order.tracking_co || order.tracking_no) && (
            <div className="mt-4 rounded-xl bg-brand-50 border border-brand-100 p-3">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-brand-600">📦 快递信息：</span>
                <span className="font-medium text-brand-800">{order.tracking_co}</span>
                <span className="font-mono font-semibold text-brand-900 break-all">{order.tracking_no}</span>
                {order.tracking_no && (
                  <>
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(order.tracking_no!);
                        } catch {
                          /* 忽略：长按可手动复制 */
                        }
                      }}
                      className="px-3 py-1.5 rounded-full border border-brand-300 text-xs text-brand-700 hover:bg-brand-100"
                    >
                      复制单号
                    </button>
                    <a
                      href={`https://m.kuaidi100.com/result?nu=${encodeURIComponent(order.tracking_no)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-full bg-brand-700 text-white text-xs hover:bg-brand-800"
                    >
                      查快递进度 →
                    </a>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
