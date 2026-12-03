import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../lib/cart';
import { money, resolveImage } from '../lib/format';
import { useToast } from '../lib/toast';
import type { Product } from '../lib/types';

export default function ProductCard({
  product,
  rating,
}: {
  product: Product;
  rating?: { avg: number; count: number };
}) {
  const { add } = useCart();
  const navigate = useNavigate();
  const toast = useToast();
  const soldOut = product.stock <= 0;
  const variants = product.variants ?? [];
  const hasVariants = variants.length > 0;
  const prices = hasVariants ? variants.map((v) => Number(v.price)) : [Number(product.price)];
  const priceLabel =
    hasVariants && Math.min(...prices) !== Math.max(...prices)
      ? `${money(Math.min(...prices))} ~ ${money(Math.max(...prices))}`
      : money(prices[0]);

  return (
    <div className="group bg-white rounded-2xl overflow-hidden border border-brand-200 shadow-sm hover:shadow-md transition flex flex-col">
      <Link
        to={`/products/${product.id}`}
        className="block aspect-[4/3] overflow-hidden bg-brand-100 relative"
      >
        <img
          src={resolveImage(product.image)}
          alt={product.name}
          loading="lazy"
          className={`w-full h-full object-cover group-hover:scale-105 transition duration-300 ${
            soldOut ? 'opacity-60 grayscale' : ''
          }`}
        />
        {soldOut && (
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[11px]">
            已售罄
          </span>
        )}
        {(product.gallery?.length ?? 0) > 0 && (
          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[11px]">
            📷 {product.gallery!.length + 1}
          </span>
        )}
      </Link>
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/products/${product.id}`}
            className="font-semibold text-brand-900 hover:text-brand-700 leading-snug"
          >
            {product.name}
          </Link>
          {product.category && (
            <Link
              to={`/products?category=${encodeURIComponent(product.category)}`}
              className="text-[11px] px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 shrink-0 hover:bg-brand-200"
            >
              {product.category}
            </Link>
          )}
        </div>
        <p className="text-sm text-brand-600 line-clamp-2 flex-1">{product.description}</p>
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <div className="text-lg font-bold text-brand-800">{priceLabel}</div>
            <div className={`text-xs ${soldOut ? 'text-red-500' : 'text-brand-500'}`}>
              {soldOut ? '已售罄' : `库存 ${product.stock}`}
              {rating && rating.count > 0 && (
                <span className="ml-2 text-amber-500">
                  ★ {rating.avg.toFixed(1)}
                  <span className="text-brand-400"> ({rating.count})</span>
                </span>
              )}
            </div>
          </div>
          <button
            disabled={soldOut}
            onClick={() => {
              // 多规格商品需要先选规格，跳到商品详情页
              if (hasVariants) {
                navigate(`/products/${product.id}`);
                return;
              }
              add(product);
              toast(`已加入购物车：${product.name}`);
            }}
            className="px-3 py-2 text-sm rounded-full bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            {soldOut ? '售罄' : hasVariants ? '选规格' : '加入购物车'}
          </button>
        </div>
      </div>
    </div>
  );
}
