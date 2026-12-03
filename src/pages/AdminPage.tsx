import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminOrders from '../components/AdminOrders';
import AdminProducts from '../components/AdminProducts';
import AdminReviews from '../components/AdminReviews';
import AdminSettings from '../components/AdminSettings';
import AdminStats from '../components/AdminStats';
import AdminFaqs from '../components/AdminFaqs';
import LowStockBanner from '../components/LowStockBanner';
import { data } from '../lib/data';
import { isCloud, isValidEmail } from '../lib/format';
import { registerAdmin } from '../lib/supabase';
import { useOrderAlert } from '../lib/useOrderAlert';
import type { OrderStatus } from '../lib/types';

type Tab = 'orders' | 'products' | 'stats' | 'reviews' | 'faqs' | 'settings';

const TAB_KEY = 'handmade_admin_tab';
const EMAIL_KEY = 'handmade_admin_email';
const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'orders', label: '订单管理' },
  { key: 'products', label: '商品管理' },
  { key: 'stats', label: '数据看板' },
  { key: 'reviews', label: '评价管理' },
  { key: 'faqs', label: '常见问题' },
  { key: 'settings', label: '收款设置' },
];

export default function AdminPage() {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);
  // 记住上次停留的标签页，刷新/重新登录不丢位置
  const [tab, setTabState] = useState<Tab>(() => {
    const v = sessionStorage.getItem(TAB_KEY) as Tab | null;
    return v && TABS.some((t) => t.key === v) ? v : 'orders';
  });
  /** 收款设置保存后 +1，让库存横幅按新阈值立即重算 */
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [email, setEmail] = useState(() => localStorage.getItem(EMAIL_KEY) ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // 登录 / 自助注册（云端模式下店主凭邀请码注册）
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [invite, setInvite] = useState('');
  const [msg, setMsg] = useState('');
  // 新订单提醒：登录后开始轮询
  const alert = useOrderAlert(authed);
  // 订单列表要显示的筛选：从菜单进入 = 全部；点提醒「查看订单」= 待核对付款
  const [orderFocus, setOrderFocus] = useState<{ filter: OrderStatus | 'all'; n: number }>({
    filter: 'all',
    n: 0,
  });

  function setTab(t: Tab) {
    setTabState(t);
    sessionStorage.setItem(TAB_KEY, t);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** 进入订单管理（可指定筛选条件），横幅保留，由店主点「知道了」关闭 */
  function gotoOrders(filter: OrderStatus | 'all' = 'all') {
    setOrderFocus((s) => ({ filter, n: s.n + 1 }));
    setTab('orders');
  }

  useEffect(() => {
    data
      .isAdmin()
      .then(setAuthed)
      .finally(() => setChecking(false));
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim();
    if (!isValidEmail(mail)) {
      setError('邮箱格式不正确，例如 shop@example.com');
      return;
    }
    if (!password) {
      setError('请输入密码');
      return;
    }
    setBusy(true);
    setError('');
    const { error: err } = await data.signIn(mail, password);
    setBusy(false);
    if (err) setError(err);
    else {
      try {
        localStorage.setItem(EMAIL_KEY, mail);
      } catch {
        /* 忽略 */
      }
      setAuthed(true);
    }
  }

  async function logout() {
    await data.signOut();
    setAuthed(false);
  }

  /** 店主自助注册：服务端校验邀请码后创建账号，成功后自动登录 */
  async function register(e: React.FormEvent) {
    e.preventDefault();
    const mail = email.trim();
    if (!mail || !password || !invite.trim()) {
      setError('请填写邮箱、密码和邀请码');
      return;
    }
    if (!isValidEmail(mail)) {
      setError('邮箱格式不正确，例如 shop@example.com');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('密码至少 8 位，且需同时包含字母和数字');
      return;
    }
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const fail = await registerAdmin(mail, password, invite.trim());
      if (fail) {
        setError(fail);
        return;
      }
      const { error: err } = await data.signIn(mail, password);
      if (err) {
        setMode('login');
        setMsg('注册成功，请用刚才的邮箱密码登录');
        setPassword('');
      } else {
        try {
          localStorage.setItem(EMAIL_KEY, mail);
        } catch {
          /* 忽略 */
        }
        setAuthed(true);
      }
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError('');
    setMsg('');
  }

  if (checking) return <p className="py-20 text-center text-brand-500">加载中…</p>;

  if (!authed)
    return (
      <div className="min-h-screen grid place-items-center bg-brand-50 px-4">
        <form
          onSubmit={mode === 'login' ? login : register}
          className="bg-white border border-brand-200 rounded-2xl p-6 w-full max-w-sm space-y-4"
        >
          <div className="text-center">
            <span className="w-10 h-10 rounded-xl bg-brand-700 text-white grid place-items-center font-bold mx-auto">
              手
            </span>
            <h1 className="font-display text-xl font-bold text-brand-900 mt-3">店主管理后台</h1>
            <p className="text-xs text-brand-500 mt-1">
              {!isCloud()
                ? '本地演示模式：邮箱格式正确 + 至少 8 位字母数字密码'
                : mode === 'login'
                  ? '使用邮箱 + 密码登录'
                  : '首次使用？用邀请码注册店主账号'}
            </p>
          </div>

          <label className="block text-sm">
            <span className="text-brand-700">邮箱</span>
            <input
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="shop@example.com"
            />
          </label>
          <label className="block text-sm">
            <span className="text-brand-700">密码</span>
            <input
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>

          {mode === 'register' && isCloud() && (
            <label className="block text-sm">
              <span className="text-brand-700">邀请码</span>
              <input
                className="mt-1 w-full px-3 py-2.5 rounded-xl border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400"
                type="password"
                value={invite}
                onChange={(e) => setInvite(e.target.value)}
                placeholder="向站长索取"
                autoComplete="off"
              />
              <span className="block mt-1 text-xs text-brand-400">邀请码由站长提供，仅店主本人使用。</span>
            </label>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}
          {msg && <p className="text-sm text-green-600">{msg}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-full bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {busy ? (mode === 'login' ? '登录中…' : '注册中…') : mode === 'login' ? '登录' : '注册并登录'}
          </button>

          {isCloud() && (
            <button
              type="button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
              className="w-full text-center text-sm text-brand-600 hover:underline"
            >
              {mode === 'login' ? '还没有账号？用邀请码注册 →' : '已有账号？去登录 →'}
            </button>
          )}

          <Link to="/" className="block text-center text-sm text-brand-500 hover:underline">
            ← 返回店铺首页
          </Link>
        </form>
      </div>
    );

  const tabButtons = TABS.map((t) => (
    <button
      key={t.key}
      onClick={() => (t.key === 'orders' ? gotoOrders() : setTab(t.key))}
      className={`shrink-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-full text-sm ${
        tab === t.key ? 'bg-brand-700 text-white' : 'text-brand-700 hover:bg-brand-100'
      }`}
    >
      {t.label}
      {t.key === 'orders' && alert.newOrders.length > 0 && (
        <span
          className={`ml-1.5 inline-block min-w-4 h-4 px-1 rounded-full text-[11px] leading-4 text-white ${
            tab === t.key ? 'bg-white text-brand-700' : 'bg-red-500'
          }`}
        >
          {alert.newOrders.length}
        </span>
      )}
    </button>
  ));

  return (
    <div className="min-h-screen bg-brand-50">
      <header className="bg-white border-b border-brand-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center gap-4">
          <span className="font-display font-bold text-brand-900 shrink-0">店主后台</span>
          <nav className="hidden sm:flex gap-1 ml-2">{tabButtons}</nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="text-brand-600 hover:underline hidden sm:inline"
            >
              查看店铺 ↗
            </Link>
            <button
              onClick={logout}
              className="px-3 py-1.5 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100"
            >
              退出
            </button>
          </div>
        </div>
        {/* 手机端：标签单独一行，可左右滑动 */}
        <nav className="sm:hidden flex gap-1 px-3 pb-2 overflow-x-auto">{tabButtons}</nav>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {alert.newOrders.length > 0 && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center gap-3 text-sm text-red-700">
            <span className="font-semibold">
              🔔 有 {alert.newOrders.length} 笔新订单
              <span className="font-normal text-red-600/80">
                （
                {alert.newOrders
                  .slice(0, 2)
                  .map((o) => o.order_no)
                  .join('、')}
                {alert.newOrders.length > 2 ? ' 等' : ''}）
              </span>
            </span>
            <button
              onClick={() => gotoOrders('pending')}
              className="px-3 py-1.5 rounded-full bg-red-600 text-white hover:bg-red-700"
            >
              查看订单
            </button>
            {alert.notifyState === 'default' && (
              <button
                onClick={alert.requestNotify}
                className="px-3 py-1.5 rounded-full border border-red-300 text-red-700 hover:bg-red-100"
              >
                开启桌面通知
              </button>
            )}
            {alert.notifyState === 'denied' && (
              <span className="text-xs text-red-500">（浏览器已拦截通知，可在地址栏左侧重新允许）</span>
            )}
            <button
              onClick={alert.dismiss}
              className="ml-auto text-xs text-red-500 hover:text-red-700 underline"
            >
              知道了
            </button>
          </div>
        )}

        <LowStockBanner onOpenProducts={() => setTab('products')} refreshKey={settingsVersion} />

        {tab === 'orders' ? (
          <AdminOrders
            refreshToken={alert.newOrders.length}
            focusFilter={orderFocus.filter}
            focusN={orderFocus.n}
            highlightIds={alert.newOrders.map((o) => o.id)}
          />
        ) : tab === 'products' ? (
          <AdminProducts />
        ) : tab === 'stats' ? (
          <AdminStats />
        ) : tab === 'reviews' ? (
          <AdminReviews />
        ) : tab === 'faqs' ? (
          <AdminFaqs />
        ) : (
          <AdminSettings onSaved={() => setSettingsVersion((v) => v + 1)} />
        )}
      </main>
    </div>
  );
}
