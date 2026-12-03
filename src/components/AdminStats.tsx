import { useEffect, useState } from 'react';
import { data } from '../lib/data';
import { money } from '../lib/format';
import type { Order } from '../lib/types';

/** 近 7 天的日期键（本地时区 YYYY-MM-DD） */
function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 数据看板：近 7 日走势、热销商品 TOP5、客单价等经营指标 */
export default function AdminStats() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const list = await data.listOrders();
      setOrders(list);
      setUpdatedAt(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <p className="py-12 text-center text-brand-500">数据加载中…</p>;

  // 成交口径：排除已取消订单（取消 = 未真正成交）
  const valid = orders.filter((o) => o.status !== 'cancelled');
  const totalAmount = valid.reduce((s, o) => s + Number(o.total), 0);
  const avgOrder = valid.length ? totalAmount / valid.length : 0;

  // 近 7 日走势
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return d;
  });
  const series = days.map((d) => {
    const key = dayKey(d);
    const mine = valid.filter((o) => dayKey(new Date(o.created_at)) === key);
    return {
      key,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      weekday: '日一二三四五六'[d.getDay()],
      count: mine.length,
      amount: mine.reduce((s, o) => s + Number(o.total), 0),
    };
  });
  const maxAmount = Math.max(...series.map((s) => s.amount), 1);
  const weekCount = series.reduce((s, x) => s + x.count, 0);
  const weekAmount = series.reduce((s, x) => s + x.amount, 0);

  // 热销 TOP5：按成交件数（排除已取消）
  const qtyMap = new Map<string, { qty: number; amount: number }>();
  for (const o of valid)
    for (const it of o.items ?? []) {
      const cur = qtyMap.get(it.name) ?? { qty: 0, amount: 0 };
      cur.qty += it.quantity;
      cur.amount += it.quantity * Number(it.price);
      qtyMap.set(it.name, cur);
    }
  const top = [...qtyMap.entries()]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
  const maxQty = Math.max(...top.map((t) => t.qty), 1);

  const doneCount = valid.filter((o) => o.status === 'done').length;
  const shipCount = valid.filter((o) => o.status === 'shipped').length;
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  const cards = [
    { label: '近 7 日成交', value: `${weekCount} 笔` },
    { label: '近 7 日金额', value: money(weekAmount) },
    { label: '平均客单价', value: money(avgOrder) },
    { label: '累计成交额', value: money(totalAmount) },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h2 className="font-display text-lg font-bold text-brand-900">数据看板</h2>
        <button
          onClick={() => void load()}
          className="px-3 py-1.5 rounded-full text-sm border border-brand-300 bg-white text-brand-700 hover:bg-brand-100"
        >
          ↻ 刷新
        </button>
        {updatedAt && <span className="text-xs text-brand-400">更新于 {updatedAt}</span>}
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {/* 概览卡片 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-2xl border border-brand-200 p-4">
            <div className="text-xs text-brand-500">{c.label}</div>
            <div className="text-2xl font-bold mt-1 text-brand-900">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {[
          { label: '待核对付款', value: pendingCount, warn: pendingCount > 0 },
          { label: '已发货', value: shipCount },
          { label: '已完成', value: doneCount },
          {
            label: '完成率',
            value: valid.length ? `${Math.round((doneCount / valid.length) * 100)}%` : '—',
          },
        ].map((c) => (
          <div
            key={c.label}
            className={`rounded-2xl border p-4 ${
              c.warn ? 'bg-amber-50 border-amber-300' : 'bg-white border-brand-200'
            }`}
          >
            <div className={`text-xs ${c.warn ? 'text-amber-700' : 'text-brand-500'}`}>{c.label}</div>
            <div className={`text-xl font-bold mt-1 ${c.warn ? 'text-amber-700' : 'text-brand-900'}`}>
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* 近 7 日柱状图 */}
        <div className="bg-white rounded-2xl border border-brand-200 p-4">
          <div className="flex items-baseline justify-between mb-1">
            <h3 className="font-semibold text-brand-900">近 7 日订单金额</h3>
            <span className="text-xs text-brand-500">金额 / 笔数</span>
          </div>
          <div className="flex items-end gap-2 mt-4">
            {series.map((s) => (
              <div key={s.key} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <span className="text-[11px] text-brand-600 tabular-nums truncate max-w-full">
                  {s.amount > 0 ? (s.amount >= 1000 ? `¥${Math.round(s.amount)}` : money(s.amount)) : ''}
                </span>
                <div className="w-full h-28 flex items-end">
                  <div
                    className={`w-full rounded-t-md min-h-[3px] ${
                      s.amount > 0 ? 'bg-brand-600' : 'bg-brand-200'
                    }`}
                    style={{
                      height: `${Math.max((s.amount / maxAmount) * 100, s.amount > 0 ? 8 : 3)}%`,
                    }}
                    title={`${s.label} 周${s.weekday}：${s.count} 笔 / ${money(s.amount)}`}
                  />
                </div>
                <span className="text-[11px] text-brand-500">{s.count} 笔</span>
                <span className="text-[11px] text-brand-400">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 热销 TOP5 */}
        <div className="bg-white rounded-2xl border border-brand-200 p-4">
          <h3 className="font-semibold text-brand-900 mb-3">热销商品 TOP5</h3>
          {top.length === 0 ? (
            <p className="py-8 text-center text-brand-500 text-sm">还没有成交订单</p>
          ) : (
            <ol className="space-y-3">
              {top.map((t, i) => (
                <li key={t.name}>
                  <div className="flex items-center gap-2 text-sm">
                    <span
                      className={`w-5 h-5 shrink-0 grid place-items-center rounded-full text-[11px] font-bold ${
                        i < 3 ? 'bg-brand-700 text-white' : 'bg-brand-100 text-brand-700'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="text-brand-900 truncate flex-1">{t.name}</span>
                    <span className="text-brand-600 shrink-0 tabular-nums">{t.qty} 件</span>
                    <span className="text-brand-400 shrink-0 tabular-nums">{money(t.amount)}</span>
                  </div>
                  <div className="h-1.5 bg-brand-100 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-brand-600 rounded-full"
                      style={{ width: `${(t.qty / maxQty) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
