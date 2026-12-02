import { Link, NavLink, Outlet } from 'react-router-dom';
import { useCart } from '../lib/cart';
import { isCloud } from '../lib/format';

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `px-3 py-2 text-sm rounded-full transition ${
          isActive ? 'bg-brand-700 text-white' : 'text-brand-800 hover:bg-brand-100'
        }`
      }
    >
      {children}
    </NavLink>
  );
}

export default function Layout() {
  const { count } = useCart();
  const demo = !isCloud();

  return (
    <div className="min-h-screen flex flex-col">
      {demo && (
        <div className="bg-amber-100 text-amber-800 text-center text-xs py-1.5 px-3">
          本地演示模式：商品与订单保存在本机浏览器中。接入 Supabase 后即为线上正式版（见《部署指南》）。
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-brand-200">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-brand-700 text-white grid place-items-center font-bold">
              手
            </span>
            <span className="font-display text-lg font-bold text-brand-900">手作工坊</span>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            <NavItem to="/">首页</NavItem>
            <NavItem to="/products">全部商品</NavItem>
            <NavItem to="/lookup">订单查询</NavItem>
            <NavItem to="/faq">常见问题</NavItem>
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
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-brand-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-8 grid gap-6 sm:grid-cols-3 text-sm text-brand-700">
          <div>
            <div className="font-bold text-brand-900 mb-2 font-display">手作工坊</div>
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
        <div className="text-center text-xs text-brand-500 pb-6">© {new Date().getFullYear()} 手作工坊</div>
      </footer>
    </div>
  );
}
