import { useEffect, useRef, useState } from 'react';
import { compressShareImage } from '../lib/compress';
import { data } from '../lib/data';
import { resolveImage } from '../lib/format';
import { DEFAULT_SETTINGS, type Settings } from '../lib/types';

const field =
  'w-full px-3 py-2 rounded-xl border border-brand-300 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 text-sm';

/** 收款设置：上传微信/支付宝收款码、付款说明与联系方式 */
export default function AdminSettings({ onSaved }: { onSaved?: () => void }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const wechatRef = useRef<HTMLInputElement>(null);
  const alipayRef = useRef<HTMLInputElement>(null);
  const iconRef = useRef<HTMLInputElement>(null);
  const ogRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    data
      .getSettings()
      .then(setSettings)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function pick(file: File | undefined, key: 'wechat_qr' | 'alipay_qr' | 'site_icon' | 'og_image') {
    if (!file) return;
    setError('');
    try {
      if (key === 'og_image') {
        if (!file.type.startsWith('image/')) throw new Error('请选择图片文件');
        // 统一转成小 JPEG + 固定单一网址 site-og.jpg：
        // 手机拍的 PNG 照片高达 3MB，微信分享图要求 300KB 内，必须转 JPEG；
        // 网址永远不变，网页里的分享图地址只需配置一次，以后换图立即生效
        const src = await compressShareImage(file);
        // 浏览器解不了的格式（如部分 HEIC）会原样返回，此时拒绝，避免传上去微信不显示
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(src.type)) {
          throw new Error('无法识别这张图片，请上传 JPG 或 PNG 格式');
        }
        const url = await data.uploadImage(src, { compress: false, fixedPath: 'site-og.jpg' });
        setSettings((s) => ({ ...s, og_image: url }));
        return;
      }
      // 收款码不压缩：保持锐利，避免扫码识别失败；小图标压缩以减小体积
      const url = await data.uploadImage(file, { compress: key !== 'site_icon' });
      setSettings((s) => ({ ...s, [key]: url }));
    } catch (e) {
      setError(e instanceof Error ? e.message : '上传失败');
    }
  }

  async function save() {
    setSaving(true);
    setError('');
    setOk(false);
    try {
      await data.saveSettings(settings);
      setOk(true);
      onSaved?.();
      setTimeout(() => setOk(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-brand-500">加载中…</p>;

  return (
    <div className="max-w-2xl">
      {/* 店铺外观：网址标题 + 小图标 */}
      <div className="bg-white border border-brand-200 rounded-2xl p-4">
        <div className="font-medium text-brand-900 mb-1">店铺外观（网址标题与小图标）</div>
        <p className="text-xs text-brand-500 mb-3">
          标题显示在浏览器标签页、顶部导航栏和页脚；小图标就是标签页 / 收藏夹上的图形；分享卡片图片是微信 / QQ
          分享链接时显示的图。改完点页面底部「保存设置」立即生效。
        </p>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] items-start sm:items-end">
          <label className="block text-sm">
            <span className="text-brand-700">网址标题</span>
            <input
              className={field + ' mt-1'}
              value={settings.site_title || ''}
              maxLength={30}
              onChange={(e) => setSettings({ ...settings, site_title: e.target.value })}
              placeholder={DEFAULT_SETTINGS.site_title}
            />
            <span className="block mt-1 text-xs text-brand-400 leading-relaxed">
              留空 = 显示默认「{DEFAULT_SETTINGS.site_title}」，如改成店名「张姐手工坊」。
            </span>
          </label>
          <div className="flex items-center gap-3">
            {settings.site_icon ? (
              <img
                src={resolveImage(settings.site_icon)}
                alt="当前小图标"
                className="w-12 h-12 rounded-xl border border-brand-100 object-cover bg-brand-50"
              />
            ) : (
              <div className="w-12 h-12 grid place-items-center border border-dashed border-brand-300 rounded-xl text-xs text-brand-400">
                默认
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button
                onClick={() => iconRef.current?.click()}
                className="px-3 py-1.5 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100"
              >
                上传小图标
              </button>
              {settings.site_icon && (
                <button
                  onClick={() => setSettings({ ...settings, site_icon: '' })}
                  className="px-3 py-1.5 rounded-full border border-red-200 text-sm text-red-500 hover:bg-red-50"
                >
                  恢复默认
                </button>
              )}
            </div>
            <input
              ref={iconRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0], 'site_icon')}
            />
          </div>
        </div>

        {/* 分享卡片图片：微信/QQ 分享链接显示的缩略图 */}
        <div className="mt-4 pt-4 border-t border-brand-100 grid gap-4 sm:grid-cols-[1fr_auto] items-start sm:items-end">
          <div>
            <span className="text-sm text-brand-700">分享卡片图片（微信 / QQ 里分享链接显示的缩略图）</span>
            <p className="mt-1 text-xs text-brand-400 leading-relaxed">
              建议 500×500 以上的图片（手机拍的 PNG/JPG 都行）。上传时<b>自动压缩成小图</b>
              ，保存后分享卡片立即更新，无需再找维护者配置网址。
            </p>
          </div>
          <div className="flex items-center gap-3">
            {settings.og_image ? (
              <img
                src={resolveImage(settings.og_image)}
                alt="当前分享卡片图片"
                className="w-20 h-20 rounded-xl border border-brand-100 object-cover bg-brand-50"
              />
            ) : (
              <div className="w-20 h-20 grid place-items-center border border-dashed border-brand-300 rounded-xl text-xs text-brand-400 text-center px-2">
                未上传
              </div>
            )}
            <input
              ref={ogRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0], 'og_image')}
            />
            <button
              onClick={() => ogRef.current?.click()}
              className="px-3 py-1.5 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100"
            >
              {settings.og_image ? '换一张' : '上传图片'}
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-amber-600 leading-relaxed">
          ⚠️ 分享卡片的<b>标题</b>
          是网站打包时固定的，后台改这里不影响；需要同步改的话说一声即可（分享卡片的图片则可在此随时更换）。
        </p>
      </div>

      <p className="text-sm text-brand-600 mt-4 mb-4">
        上传你的微信 / 支付宝<b>收款码</b>
        ，客户下单时扫码付款，付款成功后订单才会提交。收款码只保存在店铺服务器上。
      </p>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            { key: 'wechat_qr', title: '微信收款码', ref: wechatRef },
            { key: 'alipay_qr', title: '支付宝收款码', ref: alipayRef },
          ] as const
        ).map(({ key, title, ref }) => (
          <div key={key} className="bg-white border border-brand-200 rounded-2xl p-4">
            <div className="font-medium text-brand-900 mb-2">{title}</div>
            {settings[key] ? (
              <img
                src={resolveImage(settings[key])}
                alt={title}
                className="w-40 h-40 object-contain border border-brand-100 rounded-xl mx-auto"
              />
            ) : (
              <div className="w-40 h-40 grid place-items-center border border-dashed border-brand-300 rounded-xl mx-auto text-sm text-brand-400">
                未上传
              </div>
            )}
            <input
              ref={ref}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0], key)}
            />
            <div className="mt-3 flex justify-center gap-2">
              <button
                onClick={() => ref.current?.click()}
                className="px-3 py-1.5 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100"
              >
                上传图片
              </button>
              {settings[key] && (
                <button
                  onClick={() => setSettings((s) => ({ ...s, [key]: '' }))}
                  className="px-3 py-1.5 rounded-full border border-red-200 text-sm text-red-500 hover:bg-red-50"
                >
                  清除
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 bg-white border border-brand-200 rounded-2xl p-4 space-y-3">
        <label className="block text-sm">
          <span className="text-brand-700">收款码说明（付款页展示给客户）</span>
          <textarea
            className={field + ' mt-1'}
            rows={2}
            value={settings.payee_note}
            onChange={(e) => setSettings({ ...settings, payee_note: e.target.value })}
            placeholder="例如：扫码后请输入金额，付款备注写上订单号"
          />
        </label>
        <label className="block text-sm">
          <span className="text-brand-700">联系方式说明（可留空）</span>
          <input
            className={field + ' mt-1'}
            value={settings.contact_note}
            onChange={(e) => setSettings({ ...settings, contact_note: e.target.value })}
            placeholder="例如：微信号 handmade-shop"
          />
        </label>
      </div>

      <div className="mt-4 bg-white border border-brand-200 rounded-2xl p-4">
        <div className="font-medium text-brand-900 mb-1">订单与库存规则</div>
        <p className="text-xs text-brand-500 mb-3">这两项决定后台如何提醒你、以及超时订单怎么处理。</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-brand-700">超时自动取消（小时）</span>
            <input
              type="number"
              min={0}
              max={720}
              className={field + ' mt-1'}
              value={settings.auto_cancel_hours}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  auto_cancel_hours: Math.max(0, Math.min(720, Number(e.target.value) || 0)),
                })
              }
            />
            <span className="block mt-1 text-xs text-brand-400 leading-relaxed">
              0 = 不启用。超过该时长仍是「待核对付款」的订单会自动取消，并把库存加回去，防止被恶意占用。建议
              24-48。
            </span>
          </label>
          <label className="block text-sm">
            <span className="text-brand-700">低库存预警（件）</span>
            <input
              type="number"
              min={0}
              max={99}
              className={field + ' mt-1'}
              value={settings.low_stock}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  low_stock: Math.max(0, Math.min(99, Number(e.target.value) || 0)),
                })
              }
            />
            <span className="block mt-1 text-xs text-brand-400 leading-relaxed">
              库存 ≤ 该值时，商品管理里会标红「库存紧张」提醒你补货。0 = 关闭提醒。
            </span>
          </label>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving}
          className="px-5 py-2.5 rounded-full bg-brand-700 text-white text-sm hover:bg-brand-800 disabled:opacity-50"
        >
          {saving ? '保存中…' : '保存设置'}
        </button>
        {ok && <span className="text-sm text-green-600">已保存 ✓</span>}
      </div>
    </div>
  );
}
