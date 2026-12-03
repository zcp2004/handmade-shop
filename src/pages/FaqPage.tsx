import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { data, DEFAULT_FAQS } from '../lib/data';
import { DEFAULT_SETTINGS, type Faq, type Settings } from '../lib/types';

export default function FaqPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [faqs, setFaqs] = useState<Faq[]>(DEFAULT_FAQS.map((f, i) => ({ ...f, id: `faq-${i + 1}` })));
  const [open, setOpen] = useState<number | null>(0);

  useEffect(() => {
    data
      .getSettings()
      .then(setSettings)
      .catch(() => setSettings(DEFAULT_SETTINGS));
    // 读取后台维护的常见问题；读取失败时保留内置的兜底数据
    data
      .listFaqs()
      .then((list) => {
        if (list.length > 0) setFaqs(list);
      })
      .catch(() => {
        /* 用内置 FAQ */
      });
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-brand-900">常见问题</h1>
      <p className="mt-2 text-brand-600 text-sm">下单、付款、发货、售后的高频问题都在这里。</p>

      <div className="mt-6 space-y-3">
        {faqs.map((item, i) => (
          <div key={item.id} className="bg-white border border-brand-200 rounded-2xl overflow-hidden">
            <button
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
              className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-brand-50"
            >
              <span className="font-medium text-brand-900">{item.question}</span>
              <span className="text-brand-400 shrink-0">{open === i ? '−' : '＋'}</span>
            </button>
            {open === i && <p className="px-5 pb-4 text-sm leading-relaxed text-brand-700">{item.answer}</p>}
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
