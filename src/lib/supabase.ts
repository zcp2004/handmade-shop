import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

/**
 * 店主自助注册：调用 admin-register Edge Function（服务端校验邀请码后创建账号）。
 * 成功返回 null，失败返回给用户看的中文提示。
 */
export async function registerAdmin(
  email: string,
  password: string,
  inviteCode: string,
): Promise<string | null> {
  if (!url || !key) return '当前是本地演示模式，无需注册即可登录';
  try {
    const resp = await fetch(`${url}/functions/v1/admin-register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ email, password, invite_code: inviteCode }),
    });
    const body = (await resp.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!resp.ok || !body?.ok) {
      if (resp.status === 404) return '注册功能尚未部署，请联系站长';
      return body?.error ?? `注册失败（HTTP ${resp.status}），请稍后再试`;
    }
    return null;
  } catch {
    return '网络异常，请稍后再试';
  }
}
