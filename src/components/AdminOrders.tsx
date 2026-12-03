import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { data } from '../lib/data';
import { formatDate, isCloud, money } from '../lib/format';
import { orderToText } from '../lib/myOrders';
import { useToast } from '../lib/toast';
import { ORDER_STATUS_LABEL, PAY_METHOD_LABEL, type Order, type OrderStatus } from '../lib/types';

const FILTERS: Array<{ key: OrderStatus | 'all'; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: ORDER_STATUS_LABEL.pending },
  { key: 'confirmed', label: ORDER_STATUS_LABEL.confirmed },
  { key: 'shipped', label: ORDER_STATUS_LABEL.shipped },
  { key: 'done', label: ORDER_STATUS_LABEL.done },
  { key: 'cancelled', label: ORDER_STATUS_LABEL.cancelled },
];

/** 列表行内一键操作：不用展开就能推进订单 */
const QUICK_ACTION: Partial<Record<OrderStatus, { label: string; to: OrderStatus }>> = {
  pending: { label: '✓ 核对收款', to: 'confirmed' },
  confirmed: { label: '📦 标记发货', to: 'shipped' },
  shipped: { label: '✓ 标记完成', to: 'done' },
};

/**
 * @param refreshToken 变化时自动重新拉取订单（新订单提醒触发刷新）
 * @param focusFilter  进入本页时要高亮的筛选条件（默认「全部」；点提醒里的「查看订单」时为「待核对付款」）
 * @param focusN       变化时重置筛选与搜索框
 * @param highlightIds  新订单 id 列表：在列表里红框高亮（核对付款后自动取消高亮）
 */
export default function AdminOrders({
  refreshToken = 0,
  focusFilter = 'all',
  focusN = 0,
  highlightIds = [],
}: {
  refreshToken?: number;
  focusFilter?: OrderStatus | 'all';
  focusN?: number;
  highlightIds?: string[];
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  // 每次进入订单管理都从干净状态开始（不保留上次的筛选与搜索条件）
  const [filter, setFilter] = useState<OrderStatus | 'all'>(focusFilter);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  // 展开详情时正在编辑的物流信息
  const [trackCo, setTrackCo] = useState('');
  const [trackNo, setTrackNo] = useState('');
  const [savingTrack, setSavingTrack] = useState(false);
  const [updatedAt, setUpdatedAt] = useState('');
  const toast = useToast();

  function reload() {
    // 先执行一次"超时未核对订单自动取消"（设置未启用或无超时时返回 0），再拉列表
    data
      .enforceAutoCancel()
      .then((n) => {
        if (n > 0) toast(`已自动取消 ${n} 笔超时未付款订单，库存已回补`);
      })
      .catch(() => {
        /* 老库没有该函数时忽略 */
      })
      .then(() => data.listOrders())
      .then((list) => {
        setOrders(list);
        setUpdatedAt(new Date().toLocaleTimeString('zh-CN', { hour12: false }));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    reload();
  }, [refreshToken]);

  // 切换到订单管理 / 点提醒里的「查看订单」时重置条件，避免停在上次的筛选上
  useEffect(() => {
    setFilter(focusFilter);
    setKeyword('');
    setOpen(null);
    setTrackCo('');
    setTrackNo('');
  }, [focusN, focusFilter]);

  /** 展开/收起详情（展开时载入该单的物流信息） */
  function toggle(o: Order) {
    if (open === o.id) {
      setOpen(null);
      return;
    }
    setOpen(o.id);
    setTrackCo(o.tracking_co ?? '');
    setTrackNo(o.tracking_no ?? '');
    setError('');
  }

  /** 发货时填写快递公司与单号，客户凭订单号+手机号即可查到（两者都留空 = 清空物流信息） */
  async function saveTracking(order: Order, force?: { co: string; no: string }) {
    const co = (force ? force.co : trackCo).trim();
    const no = (force ? force.no : trackNo).trim();
    if (no && !co) return setError('请填写快递公司，例如：顺丰 / 中通 / 韵达');
    if (!no && co) return setError('只填了快递公司，还差单号');
    setSavingTrack(true);
    const prev = { co: order.tracking_co ?? '', no: order.tracking_no ?? '' };
    setOrders((list) =>
      list.map((o) => (o.id === order.id ? { ...o, tracking_co: co, tracking_no: no } : o)),
    );
    try {
      await data.updateOrderTracking(order.id, co, no);
      setTrackCo(co);
      setTrackNo(no);
      toast(no ? `已保存 ${order.order_no} 的物流信息` : `已清空 ${order.order_no} 的物流信息`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '物流信息保存失败');
      setOrders((list) =>
        list.map((o) => (o.id === order.id ? { ...o, tracking_co: prev.co, tracking_no: prev.no } : o)),
      );
      setTrackCo(prev.co);
      setTrackNo(prev.no);
    } finally {
      setSavingTrack(false);
    }
  }

  function changeFilter(f: OrderStatus | 'all') {
    setFilter(f);
  }

  function changeKw(k: string) {
    setKeyword(k);
  }

  async function changeStatus(order: Order, status: OrderStatus) {
    if (status === order.status) return;
    // 取消订单会自动回补库存，属于不可逆操作，先确认一次
    if (
      status === 'cancelled' &&
      !window.confirm(`确定把订单 ${order.order_no} 标为「已取消」吗？\n商品库存会自动加回去。`)
    ) {
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
    try {
      await data.updateOrderStatus(order.id, status);
      toast(`${order.order_no} 已更新为「${ORDER_STATUS_LABEL[status]}」`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '状态更新失败');
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: order.status } : o)));
    }
  }

  async function removeOrder(order: Order) {
    if (!window.confirm(`确定删除订单 ${order.order_no}？\n删除后不可恢复，客户也无法再查询到它。`)) return;
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
    setOpen(null);
    try {
      await data.deleteOrder(order.id);
      toast(`订单 ${order.order_no} 已删除`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败，请重试');
      reload();
    }
  }

  const kw = keyword.trim().toLowerCase();
  const list = orders
    .filter((o) => (filter === 'all' ? true : o.status === filter))
    .filter((o) =>
      kw
        ? o.order_no.toLowerCase().includes(kw) ||
          o.customer_name.includes(keyword.trim()) ||
          o.phone.includes(keyword.trim())
        : true,
    );

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
  const todayCount = orders.filter((o) => isToday(o.created_at)).length;
  const totalAmount = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total), 0);

  if (loading) return <p className="py-12 text-center text-brand-500">订单加载中…</p>;

  const stats = [
    { label: '待核对付款', value: pendingCount, highlight: pendingCount > 0 },
    { label: '今日订单', value: todayCount },
    { label: '累计成交', value: money(totalAmount) },
    { label: '订单总数', value: orders.length },
  ];

  return (
    <div>
      {/* 概览 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`bg-white rounded-2xl border p-4 ${
              s.highlight ? 'border-amber-300 bg-amber-50' : 'border-brand-200'
            }`}
          >
            <div className="text-xs text-brand-500">{s.label}</div>
            <div className={`text-2xl font-bold mt-1 ${s.highlight ? 'text-amber-700' : 'text-brand-900'}`}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {pendingCount > 0 && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          有 <b>{pendingCount}</b> 笔订单已付款待核对，请到微信/支付宝账单核对款项后点「核对收款」。
        </div>
      )}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => changeFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-sm border transition ${
              filter === f.key
                ? 'bg-brand-700 text-white border-brand-700'
                : 'bg-white border-brand-200 text-brand-700 hover:bg-brand-100'
            }`}
          >
            {f.label}
          </button>
        ))}
        <input
          value={keyword}
          onChange={(e) => changeKw(e.target.value)}
          placeholder="搜索订单号 / 姓名 / 手机号"
          className="order-last sm:order-none w-full sm:w-56 sm:ml-auto px-4 py-2 sm:py-1.5 rounded-full border border-brand-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400"
        />
        <button
          onClick={reload}
          className="px-3 py-1.5 rounded-full text-sm border border-brand-300 bg-white text-brand-700 hover:bg-brand-100"
          title={updatedAt ? `上次更新 ${updatedAt}` : '重新拉取订单'}
        >
          ↻ 刷新
        </button>
        {updatedAt && <span className="text-xs text-brand-400">更新于 {updatedAt}</span>}
      </div>

      {list.length === 0 && (
        <p className="py-10 text-center text-brand-500">
          {filter === 'pending'
            ? '🎉 没有待核对的订单，点「全部」查看历史订单。'
            : kw
              ? '没有匹配的订单'
              : '暂无订单'}
        </p>
      )}

      <div className="space-y-3">
        {list.map((o) => {
          const quick = QUICK_ACTION[o.status];
          // 新到的待核对订单红框高亮，店主核对后自动消失
          const isNew = highlightIds.includes(o.id) && o.status === 'pending';
          return (
            <div
              key={o.id}
              className={`bg-white rounded-2xl overflow-hidden border ${
                isNew ? 'border-red-300 shadow-[0_0_0_1px_rgba(252,113,113,0.35)]' : 'border-brand-200'
              }`}
            >
              <div
                role="button"
                tabIndex={0}
                aria-expanded={open === o.id}
                className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2 cursor-pointer hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                onClick={() => toggle(o)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggle(o);
                  }
                }}
              >
                <span className="font-mono font-semibold text-brand-900 text-sm sm:text-base">
                  {o.order_no}
                </span>
                {isNew && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[11px] animate-pulse">
                    新
                  </span>
                )}
                <StatusBadge status={o.status} />
                {o.tracking_no && (
                  <span
                    className="px-1.5 py-0.5 rounded-full bg-green-100 text-green-700 text-[11px] max-w-[10rem] truncate"
                    title={`${o.tracking_co} ${o.tracking_no}`}
                  >
                    📦 {o.tracking_co} {o.tracking_no}
                  </span>
                )}
                <span className="text-sm text-brand-600">
                  {o.customer_name} · {o.phone}
                </span>
                <span className="text-sm text-brand-500">{formatDate(o.created_at)}</span>
                <span className="font-bold text-brand-800">{money(o.total)}</span>

                <span
                  className="ml-auto w-full sm:w-auto flex items-center justify-end gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {quick && (
                    <button
                      onClick={() => changeStatus(o, quick.to)}
                      className="px-3.5 py-2 sm:py-1.5 rounded-full text-xs bg-brand-700 text-white hover:bg-brand-800"
                    >
                      {quick.label}
                    </button>
                  )}
                  <button
                    onClick={() => toggle(o)}
                    className="px-3.5 py-2 sm:py-1.5 rounded-full text-xs border border-brand-300 text-brand-700 hover:bg-brand-100"
                  >
                    {open === o.id ? '收起 ▲' : '详情 ▼'}
                  </button>
                </span>
              </div>

              {open === o.id && (
                <div className="px-4 pb-4 border-t border-brand-100 pt-3 text-sm">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1 text-brand-700">
                      <p>
                        收货人：{o.customer_name}（{o.phone}）
                      </p>
                      {o.wechat && <p>微信：{o.wechat}</p>}
                      <p>地址：{o.address}</p>
                      {o.note && <p>备注：{o.note}</p>}
                      {o.pay_method && (
                        <p className="text-brand-800">
                          付款：{PAY_METHOD_LABEL[o.pay_method]} · 已扫码 {money(o.total)}
                          {o.pay_note && ` · 留言：${o.pay_note}`}
                        </p>
                      )}
                    </div>
                    <div className="bg-brand-50 rounded-xl p-3 space-y-1">
                      {o.items.map((it, i) => (
                        <div key={i} className="flex justify-between text-brand-700">
                          <span>
                            {it.name}
                            {it.variant ? `（${it.variant}）` : ''} × {it.quantity}
                          </span>
                          <span>{money(it.price * it.quantity)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-semibold text-brand-900 border-t border-brand-200 pt-1">
                        <span>合计</span>
                        <span>{money(o.total)}</span>
                      </div>
                    </div>
                  </div>

                  {/* 物流信息：发货时填写，客户在「订单查询」页可见 */}
                  <div className="mt-3 rounded-xl bg-brand-50 border border-brand-100 p-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="block text-sm">
                        <span className="text-brand-600">快递公司</span>
                        <input
                          value={trackCo}
                          onChange={(e) => setTrackCo(e.target.value)}
                          placeholder="顺丰 / 中通 / 韵达"
                          maxLength={20}
                          className="mt-1 block w-32 px-3 py-2 rounded-lg border border-brand-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400"
                        />
                      </label>
                      <label className="block text-sm flex-1 min-w-[11rem]">
                        <span className="text-brand-600">快递单号</span>
                        <input
                          value={trackNo}
                          onChange={(e) => setTrackNo(e.target.value)}
                          placeholder="SF1234567890123"
                          maxLength={40}
                          className="mt-1 block w-full px-3 py-2 rounded-lg border border-brand-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400"
                        />
                      </label>
                      <button
                        onClick={() => saveTracking(o)}
                        disabled={savingTrack}
                        className="px-4 py-2 rounded-full bg-brand-700 text-white text-sm hover:bg-brand-800 disabled:opacity-50"
                      >
                        {savingTrack ? '保存中…' : '保存物流'}
                      </button>
                      {(o.tracking_co || o.tracking_no) && (
                        <button
                          onClick={() => saveTracking(o, { co: '', no: '' })}
                          disabled={savingTrack}
                          className="px-3 py-2 rounded-full border border-red-200 text-red-500 text-sm hover:bg-red-50 disabled:opacity-50"
                        >
                          清空
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-brand-400">
                      填好后点「📦 标记发货」，客户在订单查询页就能看到快递公司+单号，可一键复制去查件。
                      {o.tracking_no && <b className="text-green-600 ml-1">当前已填写 ✓</b>}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-brand-500">更新状态：</span>
                    {(Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]).map((s) => (
                      <button
                        key={s}
                        onClick={() => changeStatus(o, s)}
                        className={`px-3 py-2 sm:py-1 rounded-full text-xs border transition ${
                          o.status === s
                            ? 'bg-brand-700 text-white border-brand-700'
                            : 'border-brand-300 text-brand-700 hover:bg-brand-100'
                        }`}
                      >
                        {ORDER_STATUS_LABEL[s]}
                      </button>
                    ))}
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(orderToText(o));
                          toast('订单信息已复制');
                        } catch {
                          toast('复制失败，请手动选择文本');
                        }
                      }}
                      className="px-3 py-2 sm:py-1 rounded-full text-xs border border-brand-300 text-brand-700 hover:bg-brand-100"
                    >
                      复制订单信息
                    </button>
                    <button
                      onClick={() => removeOrder(o)}
                      className="px-3 py-2 sm:py-1 rounded-full text-xs border border-red-200 text-red-600 hover:bg-red-50"
                      title="删除测试订单或误单"
                    >
                      🗑 删除订单
                    </button>
                    <a
                      href={`tel:${o.phone}`}
                      className="sm:ml-auto px-3 py-2 sm:py-1 rounded-full text-xs bg-brand-100 text-brand-800 hover:bg-brand-200"
                    >
                      拨打电话
                    </a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isCloud() && (
        <p className="mt-6 text-xs text-brand-400">
          手机上也可查看：打开本站在浏览器中登录同一账号，或访问 Supabase 控制台的 Table Editor。
        </p>
      )}
      <p className="mt-2 text-xs text-brand-400">
        需要帮助？
        <Link to="/" className="underline">
          返回店铺首页
        </Link>
      </p>
    </div>
  );
}
