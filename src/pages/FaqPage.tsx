import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { data } from '../lib/data';
import { DEFAULT_SETTINGS, type Settings } from '../lib/types';

const QA: Array<{ q: string; a: string }> = [
  {
    q: '怎么下单？',
    a: '挑好商品加入购物车 → 填写收货人、电话、地址 → 用微信/支付宝扫描店铺收款码付款 → 勾选「我已付款」提交订单。全程无需注册账号。',
  },
  {
    q: '为什么要先付款才能提交订单？',
    a: '手作商品多为小批量制作，先付款可以为您锁定库存、避免被占用。店主核对到您的付款后会立即安排发货。',
  },
  {
    q: '怎么付款？会付错吗？',
    a: '下单第二步会显示店铺收款码，可直接长按识别或用另一部手机扫码支付，页面上有「复制金额」按钮可复制应付数字。付款后可在付款留言里填上流水号后四位，方便店主快速核对。',
  },
  {
    q: '多久发货？运费怎么算？',
    a: '店主核对收款后一般当天或次日发出，手工定制件可能需要 3-7 天（商品页与下单备注会说明）。运费与包邮规则以商品页说明为准，有疑问可先在订单备注里问店主。',
  },
  {
    q: '可以定制 / 刻字吗？',
    a: '大部分商品支持定制与刻字，请在「订单备注」里写清要求（文字、尺寸、颜色等），店主会在发货前与您确认细节。',
  },
  {
    q: '怎么查询订单进度？',
    a: '点顶部「订单查询」，输入订单号 + 下单手机号即可；在本机下过单的话，查询页会直接列出您的最近订单，一键查看。',
  },
  {
    q: '收到后不满意可以退换吗？',
    a: '非定制商品在不影响二次销售的情况下支持 7 天无理由退换；定制类、贴身类商品因手工制作无法退换。有问题请先联系店主，我们会负责到底。',
  },
  {
    q: '商品图片和实物一样吗？',
    a: '每件都是手工完成，会有细微差异，这正是手作的特点；图片仅供参考，色差以实物为准。',
  },
];

export default function FaqPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [open, setOpen] = useState<number | null>(0);

  useEffect(() => {
    data
      .getSettings()
      .then(setSettings)
      .catch(() => setSettings(DEFAULT_SETTINGS));
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-brand-900">常见问题</h1>
      <p className="mt-2 text-brand-600 text-sm">下单、付款、发货、售后的高频问题都在这里。</p>

      <div className="mt-6 space-y-3">
        {QA.map((item, i) => (
          <div key={item.q} className="bg-white border border-brand-200 rounded-2xl overflow-hidden">
            <button
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
              className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-brand-50"
            >
              <span className="font-medium text-brand-900">{item.q}</span>
              <span className="text-brand-400 shrink-0">{open === i ? '−' : '＋'}</span>
            </button>
            {open === i && <p className="px-5 pb-4 text-sm leading-relaxed text-brand-700">{item.a}</p>}
          </div>
        ))}
      </div>

      <div className="mt-8 bg-brand-50 border border-brand-200 rounded-2xl p-5 text-sm text-brand-700 space-y-2">
        <p className="font-semibold text-brand-900">还没解决？</p>
        {settings?.contact_note && <p>联系方式：{settings.contact_note}</p>}
        <p>
          也可以先
          <Link to="/lookup" className="text-brand-800 underline mx-1">
            查询订单
          </Link>
          或查看
          <Link to="/products" className="text-brand-800 underline mx-1">
            全部商品
          </Link>
          。
        </p>
      </div>
    </div>
  );
}
