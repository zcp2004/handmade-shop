import { Link, NavLink, Outlet } from 'react-router-dom';
import { useCart } from '../lib/cart';
import { isCloud } from '../lib/format';
import { useSiteTitle } from '../lib/site';

function NavItem({
  to,
  children,
  mobile = false,
}: {
  to: string;
  children: React.ReactNode;
  /** 手机端：加大点击区域 */
  mobile?: boolean;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `shrink-0 rounded-full transition ${
          mobile ? 'px-4 py-1.5 text-[15px]' : 'px-3 py-2 text-sm'
        } ${isActive ? 'bg-brand-700 text-white' : 'text-brand-800 hover:bg-brand-100'}`
      }
    >
      {children}
    </NavLink>
  );
}

const NAV: Array<{ to: string; label: string }> = [
  { to: '/', label: '首页' },
  { to: '/products', label: '全部商品' },
  { to: '/lookup', label: '订单查询' },
  { to: '/faq', label: '常见问题' },
];

export default function Layout() {
  const { count } = useCart();
  const demo = !isCloud();
  const siteTitle = useSiteTitle();

  return (
    <div className="min-h-screen flex flex-col">
      {demo && (
        <div className="bg-amber-100 text-amber-800 text-center text-xs py-1.5 px-3">
          本地演示模式：商品与订单保存在本机浏览器中。接入 Supabase 后即为线上正式版（见《部署指南》）。
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-brand-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 shrink-0 min-w-0">
            <span className="w-8 h-8 shrink-0 rounded-lg bg-brand-700 text-white grid place-items-center font-bold">
              {siteTitle.slice(0, 1)}
            </span>
            <span className="font-display text-lg font-bold text-brand-900 truncate">{siteTitle}</span>
          </Link>

          <nav className="hidden sm:flex items-center gap-1">
            {NAV.map((n) => (
              <NavItem key={n.to} to={n.to}>
                {n.label}
              </NavItem>
            ))}
          </nav>

          <Link
            to="/checkout"
            className="relative shrink-0 px-3 py-2 text-sm rounded-full bg-brand-100 text-brand-800 hover:bg-brand-200 transition"
          >
            购物车
            {count > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-xs grid place-items-center">
                {count}
              </span>
            )}
          </Link>
        </div>

        {/* 手机端：导航单独一行，按钮够大好点 */}
        <nav className="sm:hidden flex items-center gap-1 px-3 pb-2 overflow-x-auto">
          {NAV.map((n) => (
            <NavItem key={n.to} to={n.to} mobile>
              {n.label}
            </NavItem>
          ))}
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-brand-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-8 grid gap-6 sm:grid-cols-3 text-sm text-brand-700">
          <div>
            <div className="font-bold text-brand-900 mb-2 font-display">{siteTitle}</div>
            <p className="text-brand-600 leading-relaxed">每一件都由手工完成，略有差异，恰是手作的温度。</p>
          </div>
          <div>
            <div className="font-bold text-brand-900 mb-2">快速入口</div>
            <ul className="space-y-1">
              <li>
                <Link to="/products" className="hover:underline">
                  全部商品
                </Link>
              </li>
              <li>
                <Link to="/lookup" className="hover:underline">
                  订单查询
                </Link>
              </li>
              <li>
                <Link to="/faq" className="hover:underline">
                  常见问题
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:underline">
                  店主入口
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="font-bold text-brand-900 mb-2">下单说明</div>
            <p className="text-brand-600 leading-relaxed">
              填写收货信息后，用微信/支付宝扫描店铺收款码付款，付款成功即可提交订单。
            </p>
          </div>
        </div>
        <div className="text-center text-xs text-brand-500 pb-6">
          © {new Date().getFullYear()} {siteTitle}
        </div>
      </footer>
    </div>
  );
}
