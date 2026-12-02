import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 部署到 GitHub Pages 的项目站点时，用环境变量指定子路径，例如：
//   VITE_BASE=/handmade-shop/ npm run build
// 部署到根域名（Vercel / Netlify / 自有域名）无需设置。
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
});
