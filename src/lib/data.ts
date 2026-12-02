import { supabase } from './supabase';
import { compressImage } from './compress';
import { generateOrderNo, isCloud, isVideo } from './format';
import {
  DEFAULT_SETTINGS,
  type NewOrder,
  type NewReview,
  type Order,
  type OrderStatus,
  type Product,
  type ProductInput,
  type Review,
  type Settings,
} from './types';

/** 商店数据访问层：连接 Supabase 时走云端，否则走浏览器本地演示模式。 */
export interface DataAdapter {
  readonly mode: 'cloud' | 'demo';
  listProducts(): Promise<Product[]>;
  listAllProducts(): Promise<Product[]>;
  saveProduct(p: ProductInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;
  uploadImage(file: File, opts?: { compress?: boolean }): Promise<string>;
  createOrder(o: NewOrder): Promise<Order>;
  lookupOrder(orderNo: string, phone: string): Promise<Order | null>;
  listOrders(): Promise<Order[]>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<void>;
  /** 发货时填写/修改物流信息（快递公司 + 单号） */
  updateOrderTracking(id: string, tracking_co: string, tracking_no: string): Promise<void>;
  /** 删除订单（清理测试单/误单用） */
  deleteOrder(id: string): Promise<void>;
  listReviews(productId: string): Promise<Review[]>;
  listAllReviews(): Promise<Review[]>;
  addReview(r: NewReview): Promise<Review>;
  deleteReview(id: string): Promise<void>;
  uploadReviewMedia(file: File): Promise<string>;
  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
  /** 执行"超时未核对订单自动取消"，返回处理笔数（设置未启用时返回 0） */
  enforceAutoCancel(): Promise<number>;
  signIn(email: string, password: string): Promise<{ error: string | null }>;
  signOut(): Promise<void>;
  isAdmin(): Promise<boolean>;
}

/* ------------------------------------------------------------------ */
/* 演示模式：商品/订单保存在浏览器 localStorage，无需任何账号          */
/* ------------------------------------------------------------------ */

const LS_PRODUCTS = 'handmade_products_v1';
const LS_ORDERS = 'handmade_orders_v1';
const LS_REVIEWS = 'handmade_reviews_v1';
const LS_SETTINGS = 'handmade_settings_v1';
const LS_ADMIN = 'handmade_admin_v1';

async function loadSeedProducts(): Promise<Product[]> {
  try {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const res = await fetch(`${base}/products.json`);
    const data = (await res.json()) as Product[];
    return data.map((p, i) => ({ ...p, id: p.id || `demo-${i + 1}`, gallery: p.gallery ?? [] }));
  } catch {
    return [];
  }
}

async function loadSeedReviews(): Promise<Review[]> {
  try {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
    const res = await fetch(`${base}/reviews.json`);
    return (await res.json()) as Review[];
  } catch {
    return [];
  }
}

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

class DemoAdapter implements DataAdapter {
  readonly mode = 'demo' as const;

  private static readonly DEMO_SETTINGS: Settings = {
    wechat_qr: 'products/demo-pay-qr.svg',
    alipay_qr: 'products/demo-pay-qr.svg',
    payee_note: '这是演示用的示例收款码，请在后台「收款设置」替换成你的真实微信/支付宝收款码。',
    contact_note: '',
    auto_cancel_hours: 0,
    low_stock: 3,
  };

  private async products(): Promise<Product[]> {
    const saved = readLS<Product[] | null>(LS_PRODUCTS, null);
    if (saved) return saved;
    const seeded = await loadSeedProducts();
    writeLS(LS_PRODUCTS, seeded);
    return seeded;
  }

  private orders(): Order[] {
    return readLS<Order[]>(LS_ORDERS, []);
  }

  async listProducts(): Promise<Product[]> {
    const list = await this.products();
    return list
      .filter((p) => p.active !== false)
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'zh'));
  }

  async listAllProducts(): Promise<Product[]> {
    const list = await this.products();
    return [...list].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'zh'));
  }

  async saveProduct(p: ProductInput): Promise<Product> {
    if (!p.id) p = { ...p, id: crypto.randomUUID() };
    p = { ...p, gallery: p.gallery ?? [], active: p.active !== false };
    const list = await this.products();
    const idx = list.findIndex((x) => x.id === p.id);
    if (idx >= 0) list[idx] = p;
    else list.unshift(p);
    writeLS(LS_PRODUCTS, list);
    return p;
  }

  async deleteProduct(id: string): Promise<void> {
    const list = await this.products();
    writeLS(
      LS_PRODUCTS,
      list.filter((x) => x.id !== id),
    );
  }

  async uploadImage(file: File, opts?: { compress?: boolean }): Promise<string> {
    // 演示模式把图片存成 dataURL（建议 < 500KB，避免超出浏览器存储上限）
    const src = opts?.compress === false ? file : await compressImage(file);
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('图片读取失败'));
      reader.readAsDataURL(src);
    });
  }

  async createOrder(o: NewOrder): Promise<Order> {
    const order: Order = {
      ...o,
      id: crypto.randomUUID(),
      order_no: generateOrderNo(),
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    // 扣减库存
    const list = await this.products();
    let changed = false;
    for (const item of order.items) {
      const p = list.find((x) => x.id === item.product_id);
      if (p) {
        p.stock = Math.max(0, p.stock - item.quantity);
        changed = true;
      }
    }
    if (changed) writeLS(LS_PRODUCTS, list);
    const orders = this.orders();
    orders.unshift(order);
    writeLS(LS_ORDERS, orders);
    return order;
  }

  async lookupOrder(orderNo: string, phone: string): Promise<Order | null> {
    const no = orderNo.trim().toUpperCase();
    const tel = phone.trim();
    return this.orders().find((o) => o.order_no.toUpperCase() === no && o.phone.trim() === tel) ?? null;
  }

  async listOrders(): Promise<Order[]> {
    return this.orders();
  }

  async updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    const orders = this.orders();
    const o = orders.find((x) => x.id === id);
    if (o) {
      o.status = status;
      writeLS(LS_ORDERS, orders);
    }
  }

  async updateOrderTracking(id: string, tracking_co: string, tracking_no: string): Promise<void> {
    const orders = this.orders();
    const o = orders.find((x) => x.id === id);
    if (o) {
      o.tracking_co = tracking_co;
      o.tracking_no = tracking_no;
      writeLS(LS_ORDERS, orders);
    }
  }

  async deleteOrder(id: string): Promise<void> {
    writeLS(
      LS_ORDERS,
      this.orders().filter((x) => x.id !== id),
    );
  }

  private async reviews(): Promise<Review[]> {
    const saved = readLS<Review[] | null>(LS_REVIEWS, null);
    if (saved) return saved;
    const seeded = await loadSeedReviews();
    writeLS(LS_REVIEWS, seeded);
    return seeded;
  }

  async listReviews(productId: string): Promise<Review[]> {
    const all = await this.reviews();
    return all
      .filter((r) => r.product_id === productId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async addReview(r: NewReview): Promise<Review> {
    const review: Review = {
      ...r,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    const all = await this.reviews();
    all.unshift(review);
    writeLS(LS_REVIEWS, all);
    return review;
  }

  async deleteReview(id: string): Promise<void> {
    const all = await this.reviews();
    writeLS(
      LS_REVIEWS,
      all.filter((x) => x.id !== id),
    );
  }

  async listAllReviews(): Promise<Review[]> {
    const all = await this.reviews();
    return [...all].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async uploadReviewMedia(file: File): Promise<string> {
    if (isVideo(file.name)) throw new Error('演示模式不支持上传视频文件，请粘贴视频网址');
    const src = await compressImage(file);
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('图片读取失败'));
      reader.readAsDataURL(src);
    });
  }

  async getSettings(): Promise<Settings> {
    return { ...DemoAdapter.DEMO_SETTINGS, ...readLS<Partial<Settings>>(LS_SETTINGS, {}) };
  }

  async saveSettings(s: Settings): Promise<void> {
    writeLS(LS_SETTINGS, s);
  }

  /** 超时未核对的订单自动取消并回补库存（读取设置里的 auto_cancel_hours） */
  async enforceAutoCancel(): Promise<number> {
    const settings = await this.getSettings();
    const hours = Number(settings.auto_cancel_hours) || 0;
    if (hours <= 0) return 0;
    const cutoff = Date.now() - hours * 3600_000;
    const orders = this.orders();
    const stale = orders.filter((o) => o.status === 'pending' && new Date(o.created_at).getTime() < cutoff);
    if (stale.length === 0) return 0;

    // 回补库存
    const list = await this.products();
    for (const o of stale) {
      for (const it of o.items) {
        const p = list.find((x) => x.id === it.product_id);
        if (p) p.stock = Math.max(0, p.stock + (Number(it.quantity) || 0));
      }
      o.status = 'cancelled';
    }
    writeLS(LS_PRODUCTS, list);
    writeLS(LS_ORDERS, orders);
    return stale.length;
  }

  async signIn(email: string, password: string): Promise<{ error: string | null }> {
    if (!email.trim() || password.length < 4) return { error: '演示模式：邮箱和密码（至少 4 位）随便填即可' };
    localStorage.setItem(LS_ADMIN, '1');
    return { error: null };
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(LS_ADMIN);
  }

  async isAdmin(): Promise<boolean> {
    return localStorage.getItem(LS_ADMIN) === '1';
  }
}

/* ------------------------------------------------------------------ */
/* 云端模式：Supabase Postgres                                         */
/* ------------------------------------------------------------------ */

class CloudAdapter implements DataAdapter {
  readonly mode = 'cloud' as const;

  private require<T>(data: T | null, error: { message: string } | null): T {
    if (error) throw new Error(error.message);
    if (data === null) throw new Error('数据返回为空');
    return data;
  }

  async listProducts(): Promise<Product[]> {
    const { data, error } = await supabase!
      .from('products')
      .select('*')
      .eq('active', true)
      .order('sort')
      .order('name');
    return this.require(data, error);
  }

  async listAllProducts(): Promise<Product[]> {
    const { data, error } = await supabase!.from('products').select('*').order('sort').order('name');
    return this.require(data, error);
  }

  async saveProduct(p: ProductInput): Promise<Product> {
    const row = { ...p };
    if (row.id) {
      const { data, error } = await supabase!.from('products').update(row).eq('id', row.id).select().single();
      return this.require(data, error);
    }
    const { id: _id, ...insert } = row;
    const { data, error } = await supabase!.from('products').insert(insert).select().single();
    return this.require(data, error);
  }

  async deleteProduct(id: string): Promise<void> {
    const { error } = await supabase!.from('products').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async uploadImage(file: File, opts?: { compress?: boolean }): Promise<string> {
    const src = opts?.compress === false ? file : await compressImage(file);
    const path = `${Date.now()}_${src.name.replace(/[^\w.\-]/g, '_')}`;
    const { error } = await supabase!.storage.from('product-images').upload(path, src, { upsert: true });
    if (error) throw new Error(error.message);
    return supabase!.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }

  async createOrder(o: NewOrder): Promise<Order> {
    const order: Order = {
      ...o,
      id: crypto.randomUUID(),
      order_no: generateOrderNo(),
      status: o.status ?? 'pending',
      created_at: new Date().toISOString(),
    };
    // 游客只有「插入订单」权限，没有「读取订单」权限（否则能翻看别人的订单）。
    // 插入后再回读（.select()）会被行级安全策略拒绝、整笔回滚，所以这里只插入不回读：
    // 订单号、金额、时间在提交前已生成，直接返回这一份即可，与数据库中的行一致。
    const { error } = await supabase!.from('orders').insert(order);
    if (error) throw new Error(error.message);
    return order;
  }

  async lookupOrder(orderNo: string, phone: string): Promise<Order | null> {
    const { data, error } = await supabase!.rpc('lookup_order', {
      p_order_no: orderNo.trim(),
      p_phone: phone.trim(),
    });
    if (error) throw new Error(error.message);
    const rows = data as Order[];
    return rows?.[0] ?? null;
  }

  async listOrders(): Promise<Order[]> {
    const { data, error } = await supabase!
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    return this.require(data, error);
  }

  async updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    const { error } = await supabase!.from('orders').update({ status }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async updateOrderTracking(id: string, tracking_co: string, tracking_no: string): Promise<void> {
    const { error } = await supabase!.from('orders').update({ tracking_co, tracking_no }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async deleteOrder(id: string): Promise<void> {
    const { error } = await supabase!.from('orders').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async listReviews(productId: string): Promise<Review[]> {
    const { data, error } = await supabase!
      .from('reviews')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });
    return this.require(data, error);
  }

  async addReview(r: NewReview): Promise<Review> {
    const { data, error } = await supabase!.from('reviews').insert(r).select().single();
    return this.require(data, error);
  }

  async deleteReview(id: string): Promise<void> {
    const { error } = await supabase!.from('reviews').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  async listAllReviews(): Promise<Review[]> {
    const { data, error } = await supabase!
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false });
    return this.require(data, error);
  }

  async uploadReviewMedia(file: File): Promise<string> {
    const src = await compressImage(file);
    const path = `${Date.now()}_${src.name.replace(/[^\w.\-]/g, '_')}`;
    const { error } = await supabase!.storage.from('review-media').upload(path, src, { upsert: true });
    if (error) throw new Error(error.message);
    return supabase!.storage.from('review-media').getPublicUrl(path).data.publicUrl;
  }

  async getSettings(): Promise<Settings> {
    const { data, error } = await supabase!.from('settings').select('value').eq('id', 'main').maybeSingle();
    if (error) throw new Error(error.message);
    const value = (data?.value ?? null) as Partial<Settings> | null;
    return { ...DEFAULT_SETTINGS, ...(value ?? {}) };
  }

  async saveSettings(s: Settings): Promise<void> {
    const { error } = await supabase!.from('settings').upsert({ id: 'main', value: s }, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }

  /** 云端由 SQL 函数完成（同时配有每 30 分钟的定时任务，这里再兜底触发一次） */
  async enforceAutoCancel(): Promise<number> {
    const { data, error } = await supabase!.rpc('cancel_stale_orders');
    if (error) return 0; // 老库还没跑升级脚本时静默忽略
    return Number(data ?? 0);
  }

  async signIn(email: string, password: string): Promise<{ error: string | null }> {
    const { error } = await supabase!.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }

  async signOut(): Promise<void> {
    await supabase!.auth.signOut();
  }

  async isAdmin(): Promise<boolean> {
    const { data } = await supabase!.auth.getSession();
    return Boolean(data.session);
  }
}

export const data: DataAdapter = isCloud() ? new CloudAdapter() : new DemoAdapter();
