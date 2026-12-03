import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { SiteProvider } from './lib/site';

// 路由级代码分割：只加载当前页面需要的代码，首屏体积从 ~590KB 降到 ~200KB
const AdminPage = lazy(() => import('./pages/AdminPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));
const HomePage = lazy(() => import('./pages/HomePage'));
const LookupPage = lazy(() => import('./pages/LookupPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const OrderSuccessPage = lazy(() => import('./pages/OrderSuccessPage'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const ProductsPage = lazy(() => import('./pages/ProductsPage'));

function Loading() {
  return (
    <div className="py-20 text-center text-brand-500" role="status">
      加载中…
    </div>
  );
}

export default function App() {
  return (
    <SiteProvider>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/admin" element={<AdminPage />} />
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:id" element={<ProductPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order-success/:orderNo" element={<OrderSuccessPage />} />
            <Route path="/lookup" element={<LookupPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </SiteProvider>
  );
}
