import { useEffect, useState } from 'react';
import { data } from '../lib/data';
import type { Product } from '../lib/types';

/**
 * 库存预警横幅：库存 ≤ 设置阈值的商品集中提醒，点击跳到商品管理补货。
 * 阈值在后台「收款设置 → 低库存预警」里调整（0 = 关闭）。
 */
export default function LowStockBanner({
  onOpenProducts,
  refreshKey = 0,
}: {
  onOpenProducts: () => void;
  /** 收款设置里改了阈值时 +1，让横幅立即重算 */
  refreshKey?: number;
}) {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    let alive = true;
    Promise.all([data.listAllProducts(), data.getSettings()])
      .then(([products, settings]) => {
        if (!alive) return;
        const threshold = Number(settings.low_stock) || 0;
        if (threshold <= 0) return setItems([]);
        setItems(
          products
            .filter((p) => p.active !== false && p.stock <= threshold)
            .sort((a, b) => a.stock - b.stock),
        );
      })
      .catch(() => {
        /* 拉取失败静默 */
      });
    return () => {
      alive = false;
    };
  }, [refreshKey]);

  if (items.length === 0) return null;

  return (
    <div className="mb-4 px-4 py-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-800 text-sm flex flex-wrap items-center gap-2">
      <span className="font-semibold">⚠️ 库存紧张：</span>
      <span>
        {items
          .slice(0, 4)
          .map((p) => `${p.name}（${p.stock <= 0 ? '已售罄' : `${p.stock} 件`}）`)
          .join('、')}
        {items.length > 4 ? ` 等 ${items.length} 件` : ''}
      </span>
      <button
        onClick={onOpenProducts}
        className="ml-auto px-3 py-1.5 rounded-full bg-orange-600 text-white text-xs hover:bg-orange-700"
      >
        去补货
      </button>
    </div>
  );
}
