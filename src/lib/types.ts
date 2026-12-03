export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'done' | 'cancelled';

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: '待核对付款',
  confirmed: '已核对收款',
  shipped: '已发货',
  done: '已完成',
  cancelled: '已取消',
};

/** 收款方式 */
export type PayMethod = 'wechat' | 'alipay';

export const PAY_METHOD_LABEL: Record<PayMethod, string> = {
  wechat: '微信支付',
  alipay: '支付宝',
};

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  /** 封面图 */
  image: string;
  /** 附加媒体（图片或视频地址），封面之外的多组图/视频 */
  gallery?: string[];
  /** 是否上架（false = 下架，店铺不展示） */
  active?: boolean;
  featured: boolean;
  sort: number;
  /** 多规格选项（空数组/缺省 = 单一价格），price 为该规格售价 */
  variants?: ProductVariant[];
  created_at?: string;
}

/** 商品规格选项 */
export interface ProductVariant {
  name: string;
  price: number;
}

export type ProductInput = Omit<Product, 'created_at'>;

export interface CartItem {
  product: Product;
  quantity: number;
  /** 所选规格名（多规格商品必填，单规格为 undefined） */
  variant?: string;
}

export interface OrderItem {
  product_id: string;
  name: string;
  price: number;
  quantity: number;
  /** 下单时所选规格名 */
  variant?: string;
}

export interface Order {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  wechat: string;
  address: string;
  note: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  /** 客户扫码付款方式 */
  pay_method: PayMethod | '';
  /** 客户填写的付款留言/流水号 */
  pay_note: string;
  /** 快递公司（发货时店主填写，未发货为空） */
  tracking_co?: string;
  /** 快递单号（发货时店主填写） */
  tracking_no?: string;
  created_at: string;
}

export type NewOrder = Omit<Order, 'id' | 'created_at' | 'status' | 'tracking_co' | 'tracking_no'> & {
  status?: OrderStatus;
};

/** 商品评价 */
export interface Review {
  id: string;
  product_id: string;
  nickname: string;
  rating: number;
  content: string;
  /** 评价附带的图片/视频地址 */
  media?: string[];
  /** 店主回复（空 = 未回复） */
  reply?: string;
  created_at: string;
}

export type NewReview = Omit<Review, 'id' | 'created_at'>;

/** 常见问题 */
export interface Faq {
  id: string;
  question: string;
  answer: string;
  sort: number;
}

export type FaqInput = Omit<Faq, 'id'>;

/** 后台添加商品时可选的预设分类（也可选「自定义」自己输入） */
export const PRESET_CATEGORIES = [
  '编织',
  '陶瓷',
  '木作',
  '皮具',
  '香薰',
  '刺绣',
  '饰品',
  '针织',
  '其他',
] as const;

/** 店铺设置（收款码等） */
export interface Settings {
  /** 网址标题：浏览器标签页、导航栏、页脚显示的店名 */
  site_title: string;
  /** 站点小图标（favicon）图片地址，留空 = 网站默认图标 */
  site_icon: string;
  /** 分享卡片缩略图（微信/QQ 分享链接显示的图），留空 = 网站默认图 */
  og_image: string;
  /** 微信收款码图片地址 */
  wechat_qr: string;
  /** 支付宝收款码图片地址 */
  alipay_qr: string;
  /** 付款说明，如“转账请备注订单号” */
  payee_note: string;
  /** 联系方式说明，如微信号/手机号 */
  contact_note: string;
  /** 超过 N 小时仍未核对收款的订单自动取消并回补库存（0 = 不启用） */
  auto_cancel_hours: number;
  /** 低库存预警阈值：库存 ≤ 该值时后台标红提醒 */
  low_stock: number;
}

export const DEFAULT_SETTINGS: Settings = {
  site_title: '手作工坊',
  site_icon: '',
  og_image: '',
  wechat_qr: '',
  alipay_qr: '',
  payee_note: '',
  contact_note: '',
  auto_cancel_hours: 0,
  low_stock: 3,
};
