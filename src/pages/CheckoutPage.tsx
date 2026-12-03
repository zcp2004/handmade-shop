import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cartKey, unitPrice, useCart } from '../lib/cart';
import { data } from '../lib/data';
import { isValidCNPhone, money, normPhone, resolveImage } from '../lib/format';
import { loadProfile, saveProfile } from '../lib/profile';
import { rememberOrder } from '../lib/myOrders';
import { useToast } from '../lib/toast';
import { PAY_METHOD_LABEL, DEFAULT_SETTINGS, type PayMethod, type Settings } from '../lib/types';

type Stage = 'form' | 'pay';

export default function CheckoutPage() {
  const { items, total, setQuantity, remove, clear } = useCart();
  const navigate = useNavigate();
  const toast = useToast();
  const [stage, setStage] = useState<Stage>('form');
  const [settings, setSettings] = useState<Settings | null>(null);
  // 自动填充上次的收货信息，老客户下单只需核对
  const [form, setForm] = useState(() => ({
    customer_name: '',
    phone: '',
    wechat: '',
    address: '',
    note: '',
    ...loadProfile(),
  }));
  const [payMethod, setPayMethod] = useState<PayMethod>('wechat');
  const [payNote, setPayNote] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    data
      .getSettings()
      .then(setSettings)
      .catch(() => setSettings(DEFAULT_SETTINGS))
      .finally(() => setSettings((s) => s ?? DEFAULT_SETTINGS));
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function validateForm(): string | null {
    if (items.length === 0) return '购物车是空的，先去挑选商品吧。';
    if (!form.customer_name.trim()) return '请填写收货人姓名。';
    // 大陆手机号：11 位、1[3-9] 开头（支持带空格/连字符/+86，提交时自动归一化）
    if (!isValidCNPhone(form.phone)) return '请填写正确的11 位手机号（如 13800138000）。';
    if (!form.address.trim()) return '请填写收货地址。';
    return null;
  }

  function toPay(e: React.FormEvent) {
    e.preventDefault();
    const err = validateForm();
    if (err) return setError(err);
    setError('');
    setStage('pay');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submit() {
    if (!agreed) return setError('请确认已完成扫码付款。');
    setSubmitting(true);
    setError('');
    try {
      const order = await data.createOrder({
        order_no: '',
        ...form,
        customer_name: form.customer_name.trim(),
        phone: normPhone(form.phone),
        wechat: form.wechat.trim(),
        address: form.address.trim(),
        items: items.map((i) => ({
          product_id: i.product.id,
          name: i.product.name,
          price: unitPrice(i),
          quantity: i.quantity,
          ...(i.variant ? { variant: i.variant } : {}),
        })),
        total,
        pay_method: payMethod,
        pay_note: payNote.trim(),
      });
      clear();
      saveProfile({
        customer_name: form.customer_name.trim(),
        phone: normPhone(form.phone),
        wechat: form.wechat.trim(),
        address: form.address.trim(),
      });
      rememberOrder({
        order_no: order.order_no,
        phone: normPhone(form.phone),
        total: order.total ?? total,
        created_at: order.created_at ?? new Date().toISOString(),
      });
      navigate(`/order-success/${order.order_no}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交失败，请稍后重试。');
      setSubmitting(false);
    }
  }

  if (items.length === 0)
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="text-5xl mb-4">🧺</div>
        <p className="text-brand-700 mb-6">购物车还是空的</p>
        <Link
          to="/products"
          className="px-6 py-3 rounded-full bg-brand-700 text-white inline-block hover:bg-brand-800"
        >
          去逛逛
        </Link>
      </div>
    );

  const field =
    'w-full px-4 py-2.5 rounded-xl border border-brand-300 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-transparent';

  const qr = settings ? resolveImage(payMethod === 'wechat' ? settings.wechat_qr : settings.alipay_qr) : '';
  const qrMissing =
    stage === 'pay' &&
    settings !== null &&
    !(payMethod === 'wechat' ? settings.wechat_qr : settings.alipay_qr);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-brand-500 mb-2">
        <span className={stage === 'form' ? 'text-brand-800 font-semibold' : ''}>1. 填写收货信息</span>
        <span className="hidden sm:inline">→</span>
        <span className={stage === 'pay' ? 'text-brand-800 font-semibold' : ''}>2. 扫码付款</span>
        <span className="hidden sm:inline">→</span>
        <span>3. 提交订单</span>
      </div>
      <h1 className="font-display text-3xl font-bold text-brand-900">
        {stage === 'form' ? '确认订单' : '扫码付款'}
      </h1>

      {stage === 'form' ? (
        <form onSubmit={toPay} className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px] items-start">
          {/* 商品清单 */}
          <div className="bg-white rounded-2xl border border-brand-200 divide-y divide-brand-100">
            {items.map((i) => (
              <div key={cartKey(i)} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <img
                    src={resolveImage(i.product.image)}
                    alt={i.product.name}
                    className="w-16 h-16 shrink-0 rounded-xl object-cover bg-brand-100"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-brand-900 truncate">{i.product.name}</div>
                    <div className="text-sm text-brand-500">
                      {money(unitPrice(i))} / 件
                      {i.variant && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-brand-100 text-brand-700 text-xs">
                          {i.variant}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div className="flex items-center border border-brand-200 rounded-full">
                    <button
                      type="button"
                      className="px-3.5 py-2 sm:py-1 hover:bg-brand-100 disabled:opacity-30"
                      disabled={i.quantity <= 1}
                      onClick={() => setQuantity(cartKey(i), i.quantity - 1)}
                      aria-label="减少数量"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm">{i.quantity}</span>
                    <button
                      type="button"
                      className="px-3.5 py-2 sm:py-1 hover:bg-brand-100 disabled:opacity-30"
                      disabled={i.quantity >= Math.max(i.product.stock, 1)}
                      onClick={() => setQuantity(cartKey(i), i.quantity + 1)}
                      aria-label="增加数量"
                      title={`库存 ${i.product.stock} 件`}
                    >
                      ＋
                    </button>
                  </div>
                  <div className="w-20 text-right font-semibold text-brand-800">
                    {money(unitPrice(i) * i.quantity)}
                  </div>
                  <button
                    type="button"
                    className="text-brand-400 hover:text-red-500 text-sm px-2 py-1"
                    onClick={() => remove(cartKey(i))}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* 收货信息 */}
          <div className="bg-white rounded-2xl border border-brand-200 p-5 space-y-4 lg:sticky lg:top-20">
            <h2 className="font-semibold text-lg text-brand-900">收货信息</h2>

            <label className="block text-sm">
              <span className="text-brand-700">收货人 *</span>
              <input
                className={field + ' mt-1'}
                value={form.customer_name}
                onChange={set('customer_name')}
                placeholder="您的姓名"
                autoComplete="name"
              />
            </label>
            <label className="block text-sm">
              <span className="text-brand-700">手机号 *</span>
              <input
                className={field + ' mt-1'}
                value={form.phone}
                onChange={set('phone')}
                inputMode="tel"
                placeholder="用于店主联系您（如 13800138000）"
                autoComplete="tel"
              />
            </label>
            <label className="block text-sm">
              <span className="text-brand-700">微信号（选填）</span>
              <input
                className={field + ' mt-1'}
                value={form.wechat}
                onChange={set('wechat')}
                placeholder="方便店主发送实拍图"
              />
            </label>
            <label className="block text-sm">
              <span className="text-brand-700">收货地址 *</span>
              <input
                className={field + ' mt-1'}
                value={form.address}
                onChange={set('address')}
                placeholder="省 / 市 / 区 / 详细地址"
                autoComplete="street-address"
              />
            </label>
            <label className="block text-sm">
              <span className="text-brand-700">订单备注（选填）</span>
              <textarea
                className={field + ' mt-1'}
                rows={3}
                value={form.note}
                onChange={set('note')}
                placeholder="颜色、刻字、包装等定制要求"
              />
            </label>

            <div className="border-t border-brand-100 pt-4 flex items-center justify-between">
              <span className="text-brand-600">合计</span>
              <span className="text-2xl font-bold text-brand-800">{money(total)}</span>
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <button
              type="submit"
              className="w-full py-4 text-base rounded-full bg-brand-700 text-white hover:bg-brand-800 transition"
            >
              下一步：扫码付款
            </button>
            <p className="text-xs text-brand-500 leading-relaxed">
              下一步会显示店铺收款码，扫码支付成功后再提交订单（无需注册账号）。
            </p>
          </div>
        </form>
      ) : (
        /* ---------- 扫码付款 ---------- */
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px] items-start">
          <div className="bg-white rounded-2xl border border-brand-200 p-6">
            <div className="flex gap-2 mb-5">
              {(Object.keys(PAY_METHOD_LABEL) as PayMethod[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setPayMethod(m)}
                  className={`px-5 py-2.5 rounded-full text-sm border transition ${
                    payMethod === m
                      ? 'bg-brand-700 text-white border-brand-700'
                      : 'bg-white border-brand-300 text-brand-700 hover:bg-brand-100'
                  }`}
                >
                  {PAY_METHOD_LABEL[m]}
                </button>
              ))}
            </div>

            {qrMissing ? (
              <div className="py-10 text-center text-brand-600">
                <p className="mb-2">店主还没有上传{PAY_METHOD_LABEL[payMethod]}收款码。</p>
                <p className="text-sm text-brand-500">请更换付款方式，或联系店主（见右侧说明）后下单。</p>
              </div>
            ) : settings === null ? (
              <p className="py-10 text-center text-brand-500">收款码加载中…</p>
            ) : (
              <div className="flex flex-col items-center">
                <p className="text-brand-700 mb-1">请使用{PAY_METHOD_LABEL[payMethod]}扫一扫</p>
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <p className="text-2xl font-bold text-brand-900">向店主付款 {money(total)}</p>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(total.toFixed(2));
                        toast('已复制金额：' + total.toFixed(2));
                      } catch {
                        toast('复制失败，请长按金额手动复制');
                      }
                    }}
                    className="px-3 py-1.5 rounded-full border border-brand-300 text-xs text-brand-700 hover:bg-brand-100"
                    title="复制金额数字"
                  >
                    复制金额
                  </button>
                </div>
                <div className="border border-brand-200 rounded-2xl p-3 bg-white w-full max-w-[17rem]">
                  <img
                    src={qr}
                    alt={`${PAY_METHOD_LABEL[payMethod]}收款码`}
                    className="w-full aspect-square object-contain"
                  />
                </div>
                {settings.payee_note && (
                  <p className="mt-4 text-sm text-brand-600 text-center max-w-md">{settings.payee_note}</p>
                )}
                {settings.contact_note && (
                  <p className="mt-1 text-sm text-brand-500 text-center">联系方式：{settings.contact_note}</p>
                )}

                <label className="block text-sm mt-5 w-full max-w-md">
                  <span className="text-brand-700">付款留言 / 流水号后四位（选填）</span>
                  <input
                    className={field + ' mt-1'}
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="方便店主快速核对你的付款"
                    maxLength={50}
                  />
                </label>

                <label className="flex items-start gap-2 mt-4 text-sm text-brand-700 max-w-md">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                  />
                  <span>我已扫码并向店主支付 {money(total)}，确认付款信息无误</span>
                </label>
              </div>
            )}

            {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => {
                  setStage('form');
                  setError('');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-5 py-3 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100"
              >
                ← 返回修改
              </button>
              <button
                onClick={submit}
                disabled={submitting || qrMissing || !agreed}
                className="flex-1 py-4 text-base rounded-full bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                {submitting ? '提交中…' : '我已付款，提交订单'}
              </button>
            </div>
          </div>

          {/* 订单摘要 */}
          <div className="bg-white rounded-2xl border border-brand-200 p-5 lg:sticky lg:top-20">
            <h2 className="font-semibold text-lg text-brand-900 mb-3">订单摘要</h2>
            <div className="space-y-2 text-sm">
              {items.map((i) => (
                <div key={cartKey(i)} className="flex justify-between text-brand-700">
                  <span className="truncate mr-2">
                    {i.product.name}
                    {i.variant ? `（${i.variant}）` : ''} × {i.quantity}
                  </span>
                  <span className="shrink-0">{money(unitPrice(i) * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-brand-100 mt-3 pt-3">
              <span className="text-brand-600">合计</span>
              <span className="text-xl font-bold text-brand-800">{money(total)}</span>
            </div>
            <div className="mt-3 text-xs text-brand-500 space-y-1">
              <p>
                收货人：{form.customer_name} · {form.phone}
              </p>
              <p>地址：{form.address}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
