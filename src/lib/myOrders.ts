import { PAY_METHOD_LABEL, type Order } from './types';

/** 当前浏览器记住的订单（本机下单记录，供快速查询） */
export interface MyOrder {
  order_no: string;
  phone: string;
  total: number;
  created_at: string;
}

const LS_MY_ORDERS = 'handmade_my_orders_v1';
const MAX = 10;

export function rememberOrder(o: MyOrder): void {
  try {
    const list = listMyOrders().filter((x) => x.order_no !== o.order_no);
    list.unshift(o);
    localStorage.setItem(LS_MY_ORDERS, JSON.stringify(list.slice(0, MAX)));
  } catch {
    // 存储失败忽略
  }
}

export function listMyOrders(): MyOrder[] {
  try {
    const raw = localStorage.getItem(LS_MY_ORDERS);
    return raw ? (JSON.parse(raw) as MyOrder[]) : [];
  } catch {
    return [];
  }
}

/** 把订单整理成可复制的文本（发货留言/客服沟通用） */
export function orderToText(o: Order): string {
  const items = o.items
    .map(
      (i) =>
        `· ${i.name}${i.variant ? `（${i.variant}）` : ''} ×${i.quantity} = ¥${(i.price * i.quantity).toFixed(2)}`,
    )
    .join('\n');
  return [
    `订单号：${o.order_no}`,
    `商品：`,
    items,
    `合计：¥${Number(o.total).toFixed(2)}`,
    `付款：${o.pay_method ? PAY_METHOD_LABEL[o.pay_method] : '未注明'}${o.pay_note ? '（留言：' + o.pay_note + '）' : ''}`,
    `收货人：${o.customer_name}`,
    `电话：${o.phone}`,
    o.wechat ? `微信：${o.wechat}` : null,
    `地址：${o.address}`,
    o.tracking_no ? `快递：${o.tracking_co} ${o.tracking_no}` : null,
    o.note ? `备注：${o.note}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}
