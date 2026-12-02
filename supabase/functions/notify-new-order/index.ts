/**
 * 新订单提醒 —— Supabase Edge Function（邮件 + 微信双通道，互不阻塞）
 *
 * 触发：Supabase 控制台 → Database Webhooks → `orders` 表 INSERT → 调用本函数
 * 需要在控制台 Edge Functions → Secrets 里配置（至少配一个渠道）：
 *   邮件渠道
 *     RESEND_API_KEY  Resend API Key（https://resend.com 免费注册，每月 3000 封）
 *     NOTIFY_EMAIL    接收提醒的邮箱
 *     MAIL_FROM       选填，默认 onboarding@resend.dev（未验证域名时只能发给你自己的 Resend 账号邮箱）
 *   微信渠道（二选一即可，手机微信直接收到，推荐）
 *     SERVERCHAN_KEY  Server酱 Turbo 的 SendKey（https://sct.ftqq.com 微信扫码登录）
 *     PUSHPLUS_TOKEN  PushPlus 的一对一对接 token（https://www.pushplus.plus 微信扫码登录）
 *   其它
 *     SITE_URL        选填，邮件里"去后台核对收款"的链接
 *     WEBHOOK_SECRET  选填，设置后调用方必须带 x-webhook-secret 请求头才能触发
 *
 * 部署步骤见仓库根目录 DEPLOY.md「新订单提醒」一节。
 */

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
};

const PAY_LABEL: Record<string, string> = { wechat: '微信支付', alipay: '支付宝' };

interface OrderItem {
  name?: string;
  quantity?: number;
  price?: number | string;
}

interface OrderRow {
  order_no?: string;
  customer_name?: string;
  phone?: string;
  wechat?: string;
  address?: string;
  note?: string;
  items?: OrderItem[];
  total?: number | string;
  pay_method?: string | null;
  pay_note?: string | null;
  status?: string;
  created_at?: string;
}

/** 单个渠道的投递结果 */
interface ChannelResult {
  ok: boolean;
  channel?: string;
  error?: string;
}

function esc(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** 订单摘要（纯文本，微信推送用） */
function orderText(order: OrderRow): string {
  const items = Array.isArray(order.items) ? order.items : [];
  const total = Number(order.total ?? 0);
  const lines = [
    `订单号：${order.order_no ?? '-'}`,
    `时间：${(order.created_at ?? new Date().toISOString()).replace('T', ' ').slice(0, 16)}`,
    `收货人：${order.customer_name ?? ''} · ${order.phone ?? ''}`,
  ];
  if (order.wechat) lines.push(`微信：${order.wechat}`);
  lines.push(`地址：${order.address ?? ''}`);
  if (order.note) lines.push(`备注：${order.note}`);
  lines.push(`商品：${items.map((i) => `${i.name ?? '商品'} ×${i.quantity ?? 1}`).join('、') || '（无）'}`);
  lines.push(`合计：¥${total.toFixed(2)}`);
  lines.push(
    `付款：${PAY_LABEL[order.pay_method ?? ''] ?? '未注明'}${order.pay_note ? `（${order.pay_note}）` : ''}`,
  );
  return lines.join('\n');
}

/** 微信推送：优先 Server酱，其次 PushPlus；都没配则跳过 */
async function pushWeChat(title: string, text: string): Promise<ChannelResult> {
  const serverchan = Deno.env.get('SERVERCHAN_KEY');
  const pushplus = Deno.env.get('PUSHPLUS_TOKEN');
  if (!serverchan && !pushplus) return { ok: false, channel: '微信', error: '未配置' };

  try {
    if (serverchan) {
      const resp = await fetch(`https://sctapi.ftqq.com/${serverchan}.send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ title, desp: text }),
      });
      const body = (await resp.json().catch(() => null)) as { code?: number } | null;
      if (!resp.ok || body?.code !== 0) {
        return {
          ok: false,
          channel: 'Server酱',
          error: `HTTP ${resp.status} ${JSON.stringify(body ?? '').slice(0, 200)}`,
        };
      }
      return { ok: true, channel: 'Server酱' };
    }

    const resp = await fetch('https://www.pushplus.plus/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: pushplus, title, content: text, template: 'txt' }),
    });
    const body = (await resp.json().catch(() => null)) as { code?: number; msg?: string } | null;
    if (!resp.ok || body?.code !== 200) {
      return {
        ok: false,
        channel: 'PushPlus',
        error: `HTTP ${resp.status} ${body?.msg ?? JSON.stringify(body ?? '').slice(0, 200)}`,
      };
    }
    return { ok: true, channel: 'PushPlus' };
  } catch (err) {
    return { ok: false, channel: '微信', error: err instanceof Error ? err.message : String(err) };
  }
}

/** 邮件提醒（Resend） */
async function sendEmail(order: OrderRow, html: string): Promise<ChannelResult> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const to = Deno.env.get('NOTIFY_EMAIL');
  if (!apiKey || !to) return { ok: false, channel: '邮件', error: '未配置' };

  const total = Number(order.total ?? 0);
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('MAIL_FROM') ?? '手作工坊 <onboarding@resend.dev>',
        to: [to],
        subject: `新订单 ${order.order_no ?? ''} · ${order.customer_name ?? ''} · ¥${total.toFixed(2)}`,
        html,
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text();
      return { ok: false, channel: '邮件', error: detail.slice(0, 300) };
    }
    return { ok: true, channel: '邮件' };
  } catch (err) {
    return { ok: false, channel: '邮件', error: err instanceof Error ? err.message : String(err) };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

  const secret = Deno.env.get('WEBHOOK_SECRET');
  if (secret && req.headers.get('x-webhook-secret') !== secret) {
    return json({ ok: false, error: 'bad secret' }, 401);
  }

  try {
    const payload = await req.json();
    // Database Webhook 的报文是 { type, table, record }；直接手动调用时可传订单对象本身
    const order = (payload?.record ?? payload) as OrderRow;
    if (!order || typeof order !== 'object') return json({ ok: false, error: 'empty payload' }, 400);

    const hasWeChat = Boolean(Deno.env.get('SERVERCHAN_KEY') || Deno.env.get('PUSHPLUS_TOKEN'));
    const hasEmail = Boolean(Deno.env.get('RESEND_API_KEY') && Deno.env.get('NOTIFY_EMAIL'));
    if (!hasWeChat && !hasEmail) {
      return json({ ok: false, error: '未配置提醒渠道（微信或邮件至少配一个）' }, 500);
    }

    const items = Array.isArray(order.items) ? order.items : [];
    const total = Number(order.total ?? 0);
    const rows = items
      .map(
        (i) =>
          `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee">${esc(i.name)}</td>` +
          `<td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:center">×${esc(i.quantity)}</td>` +
          `<td style="padding:6px 10px;border-bottom:1px solid #eee;text-align:right">¥${(Number(i.price ?? 0) * Number(i.quantity ?? 0)).toFixed(2)}</td></tr>`,
      )
      .join('');

    const html = `
      <div style="font-family:system-ui,-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;max-width:520px;margin:0 auto;color:#333">
        <h2 style="margin:0 0 4px">🔔 有新订单</h2>
        <p style="color:#888;margin:0 0 16px">订单号 <b style="color:#333">${esc(order.order_no ?? '-')}</b> · ${esc(
          (order.created_at ?? new Date().toISOString()).replace('T', ' ').slice(0, 16),
        )}</p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #eee;border-radius:8px;overflow:hidden">
          ${rows || `<tr><td style="padding:8px;color:#999">（无商品明细）</td></tr>`}
          <tr><td colspan="2" style="padding:8px 10px;font-weight:bold">合计</td>
              <td style="padding:8px 10px;text-align:right;font-weight:bold">¥${total.toFixed(2)}</td></tr>
        </table>
        <p style="margin:16px 0 4px"><b>收货人：</b>${esc(order.customer_name)} · ${esc(order.phone)}</p>
        ${order.wechat ? `<p style="margin:0 0 4px"><b>微信：</b>${esc(order.wechat)}</p>` : ''}
        <p style="margin:0 0 4px"><b>地址：</b>${esc(order.address)}</p>
        ${order.note ? `<p style="margin:0 0 4px"><b>备注：</b>${esc(order.note)}</p>` : ''}
        <p style="margin:0 0 4px"><b>付款方式：</b>${esc(PAY_LABEL[order.pay_method ?? ''] ?? '未注明')}${
          order.pay_note ? `（留言：${esc(order.pay_note)}）` : ''
        }</p>
        <p style="margin:16px 0 0"><a href="${esc(Deno.env.get('SITE_URL') ?? '')}" style="color:#1d6f42">去后台核对收款 →</a></p>
      </div>`;

    // 两个渠道都尝试，互不影响：一个失败不会拖垮另一个
    const wechat = await pushWeChat(
      `🔔 新订单 ${order.order_no ?? ''} · ¥${total.toFixed(2)}`,
      orderText(order),
    );
    const email = hasEmail ? await sendEmail(order, html) : { ok: false, channel: '邮件', error: '未配置' };
    const results = { wechat, email };
    const delivered = [wechat, email].filter((r) => r.ok).map((r) => r.channel);

    if (delivered.length === 0) {
      return json({ ok: false, error: '所有提醒渠道都发送失败', results }, 502);
    }
    return json({ ok: true, delivered, results });
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
