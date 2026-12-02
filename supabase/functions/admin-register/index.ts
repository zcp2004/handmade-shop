/**
 * 店主自助注册 —— Supabase Edge Function
 *
 * 前端 `/admin` 登录页点「用邀请码注册」→ 调用本函数创建管理员账号。
 * 需要在 Supabase 控制台 → Edge Functions → Secrets 里配置：
 *   REGISTER_INVITE_CODE  必填，注册邀请码（你自己编一串，发给店主即可，随时可换）
 *   SERVICE_ROLE_KEY      必填，Project Settings → API → service_role key（只存服务端，绝不下发前端）
 *
 * 说明：账号由服务端用 admin API 创建并直接确认邮箱，店主注册完即可登录；
 *       数据库权限按"已登录"判定，因此邀请码是唯一的准入门槛——务必保密。
 *
 * 部署步骤见仓库根目录 DEPLOY.md「店主自助注册」一节。
 */

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** 常量时间比较，避免通过响应时间猜邀请码 */
function safeEqual(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: '仅支持 POST' }, 405);

  try {
    const payload = (await req.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
      invite_code?: unknown;
    } | null;
    if (!payload) return json({ ok: false, error: '请求格式不正确' }, 400);

    const email = String(payload.email ?? '')
      .trim()
      .toLowerCase();
    const password = String(payload.password ?? '');
    const invite = String(payload.invite_code ?? '').trim();

    const needInvite = Deno.env.get('REGISTER_INVITE_CODE');
    const serviceKey = Deno.env.get('SERVICE_ROLE_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    if (!needInvite || !serviceKey || !supabaseUrl) {
      return json({ ok: false, error: '注册功能未配置，请联系站长' }, 500);
    }
    if (!invite) return json({ ok: false, error: '请输入邀请码' }, 400);
    if (!safeEqual(invite, needInvite)) return json({ ok: false, error: '邀请码不正确' }, 403);
    if (!EMAIL_RE.test(email)) return json({ ok: false, error: '邮箱格式不正确' }, 400);
    if (password.length < 6) return json({ ok: false, error: '密码至少 6 位' }, 400);

    // 用 service role 调 GoTrue admin API 创建用户（绕过"开放注册"开关，且直接确认邮箱）
    const resp = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password, email_confirm: true }),
    });
    const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null;

    if (!resp.ok) {
      const msg = String(body?.msg ?? body?.message ?? body?.error_description ?? '');
      if (/exist|already/i.test(msg)) {
        return json({ ok: false, error: '该邮箱已注册，请直接登录' }, 400);
      }
      return json({ ok: false, error: msg ? `注册失败：${msg}` : `注册失败（HTTP ${resp.status}）` }, 400);
    }

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
