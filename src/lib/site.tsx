import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { data } from './data';
import { resolveImage } from './format';
import { DEFAULT_SETTINGS } from './types';

/**
 * 站点身份：把后台「店铺外观」设置的标题 / 小图标应用到当前页面。
 * - 标题 → 浏览器标签页（document.title）
 * - 图标 → 收藏夹 / 标签页小图标（favicon），同时更新手机「添加到主屏幕」图标
 * 注：微信/QQ 分享链接的标题是构建时固定的，后台改动不影响分享卡片。
 */

const SiteContext = createContext(DEFAULT_SETTINGS.site_title);

/** 网站默认图标（index.html 里写的），清除自定义图标时还原 */
let defaultFavicon: { href: string; type: string } | null = null;
let defaultAppleIcon: string | null = null;

/** 按扩展名推断图标 MIME 类型 */
function iconType(src: string): string {
  const ext = (src.split('?')[0].split('.').pop() || '').toLowerCase();
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'ico') return 'image/x-icon';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  return 'image/png';
}

function applyIdentity(title: string, icon: string) {
  document.title = title;

  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link) {
    if (!defaultFavicon) {
      defaultFavicon = {
        href: link.getAttribute('href') ?? '',
        type: link.getAttribute('type') ?? 'image/svg+xml',
      };
    }
    if (icon) {
      link.setAttribute('href', resolveImage(icon));
      link.setAttribute('type', iconType(icon));
    } else {
      link.setAttribute('href', defaultFavicon.href);
      link.setAttribute('type', defaultFavicon.type);
    }
  }

  const apple = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (apple) {
    if (defaultAppleIcon === null) defaultAppleIcon = apple.getAttribute('href') ?? '';
    apple.setAttribute('href', icon ? resolveImage(icon) : defaultAppleIcon);
  }
}

/** 页面挂载一次：读取设置并应用标题/图标，同时把店名提供给导航栏、页脚等 */
export function SiteProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState(DEFAULT_SETTINGS.site_title);

  useEffect(() => {
    let alive = true;
    data
      .getSettings()
      .then((s) => {
        if (!alive) return;
        const t = (s.site_title || '').trim() || DEFAULT_SETTINGS.site_title;
        setTitle(t);
        applyIdentity(t, (s.site_icon || '').trim());
      })
      .catch(() => {
        /* 读不到设置就保持默认，不影响使用 */
      });
    return () => {
      alive = false;
    };
  }, []);

  return <SiteContext.Provider value={title}>{children}</SiteContext.Provider>;
}

/** 当前店名（导航栏、页脚等展示用） */
export function useSiteTitle(): string {
  return useContext(SiteContext);
}
