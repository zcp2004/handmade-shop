import { useCallback, useEffect, useRef, useState } from 'react';
import { data } from './data';
import { useToast } from './toast';
import type { Order } from './types';

const SEEN_KEY = 'handmade_seen_orders_v1';
/** 轮询间隔：云端模式每 20 秒查一次新订单（演示模式读本地，开销极小） */
const POLL_MS = 20000;

function readSeen(): string[] {
  try {
    const raw = sessionStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function writeSeen(ids: string[]) {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(0, 300)));
  } catch {
    /* 忽略 */
  }
}

/** 有新订单时"叮"一声（浏览器要求先有交互才能出声，首次点击页面后即可用） */
function beep() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987, ctx.currentTime); // B5
    osc.frequency.setValueAtTime(1318, ctx.currentTime + 0.14); // E6
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
    osc.onended = () => void ctx.close();
  } catch {
    /* 静默失败 */
  }
}

export type NotifyState = 'unsupported' | 'default' | 'granted' | 'denied';

export interface OrderAlert {
  /** 本次登录期间出现的新订单（未点"知道了"前保留） */
  newOrders: Order[];
  notifyState: NotifyState;
  /** 申请浏览器桌面通知权限 */
  requestNotify(): void;
  /** 标记为已读 */
  dismiss(): void;
}

/**
 * 店主端新订单提醒：后台打开时每 20 秒轮询一次，
 * 发现新订单 → 红色徽标 + 提示音 + toast + 浏览器桌面通知。
 * 首次进入会把已有订单记为"已读"，历史订单不会重复提醒。
 */
export function useOrderAlert(enabled: boolean): OrderAlert {
  const [newOrders, setNewOrders] = useState<Order[]>([]);
  const [notifyState, setNotifyState] = useState<NotifyState>('default');
  const toast = useToast();
  const seenRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    setNotifyState(
      typeof window === 'undefined' || !('Notification' in window)
        ? 'unsupported'
        : (Notification.permission as NotifyState),
    );
  }, []);

  const alertNew = useCallback(
    (found: Order[]) => {
      if (found.length === 0) return;
      setNewOrders((prev) => {
        const ids = new Set(prev.map((o) => o.id));
        const merged = [...prev, ...found.filter((o) => !ids.has(o.id))];
        if (prev.length === 0) toast(`🔔 有 ${merged.length} 笔新订单待核对`);
        return merged;
      });
      beep();
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          const n = new Notification('手作工坊 · 新订单', {
            body: found
              .slice(0, 3)
              .map((o) => `${o.order_no} · ${o.customer_name} · ¥${Number(o.total).toFixed(2)}`)
              .join('\n'),
            tag: 'handmade-new-order',
          });
          n.onclick = () => {
            window.focus();
            n.close();
          };
        } catch {
          /* 某些浏览器需要 Service Worker，失败则忽略 */
        }
      }
    },
    [toast],
  );

  useEffect(() => {
    if (!enabled) return; // 退出登录时保留已读记录，重新登录不重复提醒
    let alive = true;

    async function tick() {
      try {
        const list = await data.listOrders();
        if (!alive) return;
        if (seenRef.current === null) {
          const stored = readSeen();
          if (stored.length > 0) {
            // 上次离开后仍有"已读"记录：继续沿用，期间产生的新订单会在此提醒
            seenRef.current = new Set(stored);
          } else {
            // 首次使用：把当前所有订单记为已读，避免历史订单刷屏
            const ids = list.map((o) => o.id);
            seenRef.current = new Set(ids);
            writeSeen(ids);
            return;
          }
        }
        const fresh = list.filter((o) => !seenRef.current!.has(o.id));
        if (fresh.length === 0) return;
        for (const o of fresh) seenRef.current.add(o.id);
        writeSeen([...seenRef.current]);
        alertNew(fresh);
      } catch {
        /* 轮询失败（断网等）静默忽略，下一轮重试 */
      }
    }

    void tick();
    const timer = window.setInterval(() => void tick(), POLL_MS);
    // 切回/聚焦页面时立即检查一次，不必等下一个轮询周期
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [enabled, alertNew]);

  const requestNotify = useCallback(() => {
    if (typeof Notification === 'undefined') return;
    void Notification.requestPermission().then((p) => setNotifyState(p as NotifyState));
  }, []);

  const dismiss = useCallback(() => setNewOrders([]), []);

  return { newOrders, notifyState, requestNotify, dismiss };
}
