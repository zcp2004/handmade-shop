import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { data } from './data';
import { useToast } from './toast';
import type { CartItem, Product } from './types';

const LS_CART = 'handmade_cart_v1';

/** 购物车行的唯一键：同商品不同规格算两行 */
export function cartKey(i: { product: { id: string }; variant?: string }): string {
  return `${i.product.id}::${i.variant ?? ''}`;
}

/** 该行的单价：多规格商品取所选规格价，否则取商品价 */
export function unitPrice(i: {
  product: { price: number; variants?: { name: string; price: number }[] };
  variant?: string;
}): number {
  if (i.variant && i.product.variants) {
    const v = i.product.variants.find((x) => x.name === i.variant);
    if (v) return Number(v.price);
  }
  return Number(i.product.price);
}

interface CartCtx {
  items: CartItem[];
  count: number;
  total: number;
  add(product: Product, quantity?: number, variant?: string): void;
  setQuantity(key: string, quantity: number): void;
  remove(key: string): void;
  clear(): void;
}

const Ctx = createContext<CartCtx | null>(null);

function load(): CartItem[] {
  try {
    const raw = localStorage.getItem(LS_CART);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);
  const toast = useToast();
  const synced = useRef(false);

  useEffect(() => {
    localStorage.setItem(LS_CART, JSON.stringify(items));
  }, [items]);

  // 购物车保鲜：进入店铺时用最新价格/库存/上下架状态同步一次，
  // 避免店主改价或下架后顾客按旧价格下单
  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    data
      .listProducts()
      .then((fresh) => {
        const map = new Map(fresh.map((p) => [p.id, p]));
        setItems((prev) => {
          if (prev.length === 0) return prev;
          const dropped: string[] = [];
          const next = prev.flatMap<CartItem>((i) => {
            const p = map.get(i.product.id);
            if (!p) {
              dropped.push(i.product.name);
              return [];
            }
            // 规格已被店主删掉时，退回商品价并清掉规格标记
            const variant =
              i.variant && (p.variants ?? []).some((v) => v.name === i.variant) ? i.variant : undefined;
            return [{ product: p, quantity: Math.min(i.quantity, Math.max(p.stock, 1)), variant }];
          });
          if (dropped.length > 0) setTimeout(() => toast(`已移除下架商品：${dropped.join('、')}`), 300);
          return next;
        });
      })
      .catch(() => {
        // 拉取失败（离线等）时保留原购物车
      });
  }, [toast]);

  const value = useMemo<CartCtx>(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const total = items.reduce((s, i) => s + i.quantity * unitPrice(i), 0);
    return {
      items,
      count,
      total,
      add(product, quantity = 1, variant) {
        setItems((prev) => {
          const key = `${product.id}::${variant ?? ''}`;
          const found = prev.find((i) => cartKey(i) === key);
          if (found) {
            return prev.map((i) =>
              cartKey(i) === key
                ? { ...i, quantity: Math.min(i.quantity + quantity, Math.max(product.stock, 1)) }
                : i,
            );
          }
          return [...prev, { product, quantity: Math.min(quantity, Math.max(product.stock, 1)), variant }];
        });
      },
      setQuantity(key, quantity) {
        if (quantity <= 0) {
          setItems((prev) => prev.filter((i) => cartKey(i) !== key));
          return;
        }
        setItems((prev) =>
          prev.map((i) =>
            cartKey(i) === key ? { ...i, quantity: Math.min(quantity, Math.max(i.product.stock, 1)) } : i,
          ),
        );
      },
      remove(key) {
        setItems((prev) => prev.filter((i) => cartKey(i) !== key));
      },
      clear() {
        setItems([]);
      },
    };
  }, [items]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCart 必须在 CartProvider 内使用');
  return ctx;
}
