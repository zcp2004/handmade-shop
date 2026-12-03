import { useEffect, useMemo, useRef, useState } from 'react';
import { data } from '../lib/data';
import { isVideo, money, resolveImage } from '../lib/format';
import { useToast } from '../lib/toast';
import { PRESET_CATEGORIES, type Product, type ProductInput } from '../lib/types';

const EMPTY: ProductInput = {
  id: '',
  name: '',
  category: '',
  price: 0,
  stock: 1,
  description: '',
  image: '',
  gallery: [],
  active: true,
  featured: false,
  sort: 0,
  variants: [],
};

const field =
  'w-full px-3 py-2 rounded-xl border border-brand-300 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400 text-sm';

export default function AdminProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<ProductInput | null>(null);
  /** 分类选择器是否处于「自定义输入」模式 */
  const [customCat, setCustomCat] = useState(false);
  const [saving, setSaving] = useState(false);
  const [galleryUrl, setGalleryUrl] = useState('');
  /** 低库存预警阈值（0 = 关闭），来自后台「收款设置」 */
  const [lowStock, setLowStock] = useState(0);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const galleryFileRef = useRef<HTMLInputElement>(null);

  /** 分类下拉选项 = 预设分类 + 已有商品用到的分类（保证旧分类不会从列表里消失） */
  const catOptions = useMemo(() => {
    const list: string[] = [...PRESET_CATEGORIES];
    const add = (c: string) => {
      if (c && !list.includes(c)) list.push(c);
    };
    products.forEach((p) => add(p.category));
    if (editing?.category) add(editing.category);
    return list;
  }, [products, editing]);

  async function refresh() {
    try {
      setProducts(await data.listAllProducts());
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    data
      .getSettings()
      .then((s) => setLowStock(Number(s.low_stock) || 0))
      .catch(() => {
        /* 拿不到就用默认：不提醒 */
      });
  }, []);

  /** 后台快捷改库存 / 上下架，点一下即保存 */
  async function quickUpdate(p: Product, patch: Partial<ProductInput>) {
    const next = { ...p, ...patch };
    setProducts((prev) => prev.map((x) => (x.id === p.id ? next : x)));
    try {
      await data.saveProduct(next);
      if (patch.active !== undefined) toast(`「${p.name}」已${patch.active ? '上架' : '下架'}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
      void refresh();
    }
  }

  async function save() {
    if (!editing) return;
    if (!editing.name.trim()) return setError('请填写商品名称');
    // 多规格商品以规格价为准，基础价自动取最低规格价
    const variants = (editing.variants ?? []).filter((v) => v.name.trim());
    if (variants.length > 0) {
      if (variants.some((v) => !(Number(v.price) > 0))) return setError('每个规格都要填有效价格');
      const dup = variants.find((v, i) => variants.findIndex((x) => x.name === v.name) !== i);
      if (dup) return setError(`规格名重复：「${dup.name}」`);
      if (!(editing.stock > 0)) return setError('多规格商品也要填库存（所有规格共用）');
    }
    const basePrice = variants.length > 0 ? Math.min(...variants.map((v) => Number(v.price))) : editing.price;
    if (!(basePrice > 0)) return setError('请填写有效价格');
    setSaving(true);
    setError('');
    try {
      const saved = await data.saveProduct({
        ...editing,
        name: editing.name.trim(),
        price: basePrice,
        variants: variants.map((v) => ({ name: v.name.trim(), price: Number(v.price) })),
      });
      setProducts((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setEditing(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast(`「${saved.name}」已保存`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Product) {
    if (!confirm(`确定删除「${p.name}」？删除后不可恢复。`)) return;
    try {
      await data.deleteProduct(p.id);
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
      toast(`「${p.name}」已删除`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败');
    }
  }

  async function pickImage(file: File | undefined) {
    if (!file || !editing) return;
    setError('');
    try {
      const url = await data.uploadImage(file);
      setEditing({ ...editing, image: url });
    } catch (e) {
      setError(e instanceof Error ? e.message : '图片上传失败');
    }
  }

  async function pickGallery(files: FileList | null) {
    if (!files || !editing || files.length === 0) return;
    setError('');
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        urls.push(await data.uploadImage(f));
      }
      setEditing({ ...editing, gallery: [...(editing.gallery ?? []), ...urls] });
      if (galleryFileRef.current) galleryFileRef.current.value = '';
    } catch (e) {
      setError(e instanceof Error ? e.message : '上传失败');
    }
  }

  function addGalleryUrl() {
    const url = galleryUrl.trim();
    if (!url || !editing) return;
    setEditing({ ...editing, gallery: [...(editing.gallery ?? []), url] });
    setGalleryUrl('');
  }

  function removeGallery(i: number) {
    if (!editing) return;
    const g = [...(editing.gallery ?? [])];
    g.splice(i, 1);
    setEditing({ ...editing, gallery: g });
  }

  function moveGallery(i: number, dir: -1 | 1) {
    if (!editing) return;
    const g = [...(editing.gallery ?? [])];
    const j = i + dir;
    if (j < 0 || j >= g.length) return;
    [g[i], g[j]] = [g[j], g[i]];
    setEditing({ ...editing, gallery: g });
  }

  if (loading) return <p className="py-12 text-center text-brand-500">商品加载中…</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <p className="text-sm text-brand-600">
          共 {products.length} 件商品（已上架 {products.filter((p) => p.active !== false).length} 件）
        </p>
        <button
          onClick={() => {
            setGalleryUrl('');
            setCustomCat(false);
            setEditing({ ...EMPTY, variants: [] });
          }}
          className="px-4 py-2 rounded-full bg-brand-700 text-white text-sm hover:bg-brand-800"
        >
          ＋ 添加商品
        </button>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const isActive = p.active !== false;
          return (
            <div key={p.id} className="bg-white border border-brand-200 rounded-2xl overflow-hidden flex">
              <div className="w-24 shrink-0 bg-brand-100">
                <img src={resolveImage(p.image)} alt={p.name} className="w-full h-full object-cover" />
              </div>
              <div className="p-3 flex-1 min-w-0">
                <div className="font-medium text-brand-900 truncate">
                  {p.name}
                  {p.featured && <span className="ml-1 text-xs text-red-500">★精选</span>}
                  {!isActive && <span className="ml-1 text-xs text-gray-400">（已下架）</span>}
                </div>
                <div className="text-xs text-brand-500">
                  {lowStock > 0 && isActive && p.stock <= lowStock && (
                    <span className="mr-1 inline-block px-1.5 py-0.5 rounded bg-red-100 text-red-600 font-medium">
                      {p.stock <= 0 ? '已售罄' : '⚠️ 库存紧张'}
                    </span>
                  )}
                  {p.category} · 库存{' '}
                  <span className="inline-flex items-center gap-1 align-middle">
                    <button
                      className="w-7 h-7 sm:w-5 sm:h-5 rounded border border-brand-300 leading-none text-brand-700 hover:bg-brand-100 disabled:opacity-30"
                      disabled={p.stock <= 0}
                      onClick={() => quickUpdate(p, { stock: Math.max(0, p.stock - 1) })}
                      aria-label="减少库存"
                    >
                      −
                    </button>
                    <b className="text-brand-800 min-w-6 text-center">{p.stock}</b>
                    <button
                      className="w-7 h-7 sm:w-5 sm:h-5 rounded border border-brand-300 leading-none text-brand-700 hover:bg-brand-100"
                      onClick={() => quickUpdate(p, { stock: p.stock + 1 })}
                      aria-label="增加库存"
                    >
                      ＋
                    </button>
                  </span>
                </div>
                <div className="text-brand-800 font-semibold mt-1">
                  {(p.variants ?? []).length > 0
                    ? `${money(Math.min(...(p.variants ?? []).map((v) => Number(v.price))))} 起 · ${(p.variants ?? []).length} 个规格`
                    : money(p.price)}
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button
                    onClick={() => quickUpdate(p, { active: !isActive })}
                    className={`text-xs px-3 py-1.5 sm:py-1 sm:px-2.5 rounded-full border ${
                      isActive
                        ? 'border-brand-300 text-brand-700 hover:bg-brand-100'
                        : 'border-green-200 text-green-600 hover:bg-green-50'
                    }`}
                  >
                    {isActive ? '下架' : '重新上架'}
                  </button>
                  <button
                    onClick={() => {
                      setCustomCat(false);
                      setEditing({ ...p, variants: p.variants ?? [] });
                    }}
                    className="text-xs px-3 py-1.5 sm:py-1 sm:px-2.5 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100"
                  >
                    编辑
                  </button>
                  <button
                    onClick={() => remove(p)}
                    className="text-xs px-3 py-1.5 sm:py-1 sm:px-2.5 rounded-full border border-red-200 text-red-500 hover:bg-red-50"
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {products.length === 0 && (
        <p className="py-10 text-center text-brand-500">还没有商品，点右上角「添加商品」。</p>
      )}

      {/* 编辑弹窗 */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold text-lg text-brand-900">{editing.id ? '编辑商品' : '添加商品'}</h3>

            <label className="block text-sm">
              <span className="text-brand-700">商品名称 *</span>
              <input
                className={field + ' mt-1'}
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="text-brand-700">分类</span>
                {customCat ? (
                  <>
                    <input
                      className={field + ' mt-1'}
                      value={editing.category}
                      onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                      placeholder="输入新分类名，如：编织花"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setCustomCat(false)}
                      className="mt-1 text-xs text-brand-500 hover:text-brand-700 underline"
                    >
                      ← 改回从列表选择
                    </button>
                  </>
                ) : (
                  <select
                    className={field + ' mt-1'}
                    value={editing.category}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === '__custom__') setCustomCat(true);
                      else setEditing({ ...editing, category: v });
                    }}
                  >
                    <option value="">（未分类）</option>
                    {catOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="__custom__">＋ 自定义分类…</option>
                  </select>
                )}
              </label>
              <label className="block text-sm">
                <span className="text-brand-700">排序（小的在前）</span>
                <input
                  className={field + ' mt-1'}
                  type="number"
                  value={editing.sort}
                  onChange={(e) => setEditing({ ...editing, sort: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="block text-sm">
                <span className="text-brand-700">价格（元）*</span>
                <input
                  className={field + ' mt-1'}
                  type="number"
                  min={0}
                  step="0.01"
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) || 0 })}
                />
              </label>
              <label className="block text-sm">
                <span className="text-brand-700">库存 *</span>
                <input
                  className={field + ' mt-1'}
                  type="number"
                  min={0}
                  value={editing.stock}
                  onChange={(e) =>
                    setEditing({ ...editing, stock: Math.max(0, Number(e.target.value) || 0) })
                  }
                />
              </label>
            </div>

            {/* 多规格：留空 = 单一价格 */}
            <div className="text-sm border border-dashed border-brand-300 rounded-xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-brand-700 font-medium">多规格（选填）</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      variants: [...(editing.variants ?? []), { name: '', price: editing.price }],
                    })
                  }
                  className="px-3 py-1 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100"
                >
                  ＋ 加规格
                </button>
              </div>
              <p className="mt-1 text-xs text-brand-400">
                如颜色/尺寸，留空则按上面的单一价格销售；库存由所有规格共用。
              </p>

              {(editing.variants ?? []).length > 0 && (
                <div className="mt-2 space-y-2">
                  {(editing.variants ?? []).map((v, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        className={field}
                        value={v.name}
                        maxLength={20}
                        placeholder="规格名，如 米白"
                        onChange={(e) => {
                          const list = [...(editing.variants ?? [])];
                          list[i] = { ...list[i], name: e.target.value };
                          setEditing({ ...editing, variants: list });
                        }}
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-brand-500">¥</span>
                        <input
                          className={field + ' w-24'}
                          type="number"
                          min={0}
                          step="0.01"
                          value={v.price}
                          onChange={(e) => {
                            const list = [...(editing.variants ?? [])];
                            list[i] = { ...list[i], price: Number(e.target.value) || 0 };
                            setEditing({ ...editing, variants: list });
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="删除该规格"
                        className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 shrink-0"
                        onClick={() => {
                          const list = [...(editing.variants ?? [])];
                          list.splice(i, 1);
                          setEditing({ ...editing, variants: list });
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <label className="block text-sm">
              <span className="text-brand-700">商品描述</span>
              <textarea
                className={field + ' mt-1'}
                rows={4}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="材质、尺寸、制作工艺、注意事项…"
              />
            </label>

            <div className="text-sm">
              <span className="text-brand-700">商品图片</span>
              <div className="mt-1 flex items-center gap-3">
                {editing.image && (
                  <img
                    src={resolveImage(editing.image)}
                    alt=""
                    className="w-16 h-16 rounded-xl object-cover bg-brand-100"
                  />
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => pickImage(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-1.5 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100"
                >
                  上传图片
                </button>
              </div>
              <input
                className={field + ' mt-2'}
                value={editing.image}
                onChange={(e) => setEditing({ ...editing, image: e.target.value })}
                placeholder="或直接粘贴图片网址"
              />
            </div>

            {/* 相册：多图 + 视频 */}
            <div className="text-sm">
              <span className="text-brand-700">相册（多张图片 / 视频，商品页从第 2 个起依次展示）</span>

              {(editing.gallery ?? []).length > 0 && (
                <div className="mt-2 space-y-2">
                  {(editing.gallery ?? []).map((src, i) => (
                    <div
                      key={src + i}
                      className="flex items-center gap-2 border border-brand-100 rounded-xl p-2"
                    >
                      {isVideo(src) ? (
                        <span className="w-12 h-12 rounded-lg bg-brand-200 grid place-items-center text-brand-700 shrink-0">
                          ▶
                        </span>
                      ) : (
                        <img
                          src={resolveImage(src)}
                          alt=""
                          className="w-12 h-12 rounded-lg object-cover bg-brand-100 shrink-0"
                        />
                      )}
                      <span className="flex-1 truncate text-xs text-brand-500">
                        {src.startsWith('data:') ? '本机上传的图片' : src}
                      </span>
                      <button
                        type="button"
                        className="px-2 py-1 text-xs border border-brand-200 rounded-lg text-brand-600 hover:bg-brand-50 disabled:opacity-30"
                        disabled={i === 0}
                        onClick={() => moveGallery(i, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="px-2 py-1 text-xs border border-brand-200 rounded-lg text-brand-600 hover:bg-brand-50 disabled:opacity-30"
                        disabled={i === (editing.gallery ?? []).length - 1}
                        onClick={() => moveGallery(i, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="px-2 py-1 text-xs border border-red-200 rounded-lg text-red-500 hover:bg-red-50"
                        onClick={() => removeGallery(i)}
                      >
                        删除
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <input
                ref={galleryFileRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(e) => pickGallery(e.target.files)}
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => galleryFileRef.current?.click()}
                  className="px-3 py-1.5 rounded-full border border-brand-300 text-brand-700 hover:bg-brand-100 shrink-0"
                >
                  上传图片/视频
                </button>
                <input
                  className={field}
                  value={galleryUrl}
                  onChange={(e) => setGalleryUrl(e.target.value)}
                  placeholder="或粘贴图片/视频网址"
                />
                <button
                  type="button"
                  onClick={addGalleryUrl}
                  className="px-3 py-1.5 rounded-full bg-brand-100 text-brand-800 hover:bg-brand-200 shrink-0"
                >
                  添加
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-brand-700">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
              />
              设为精选（显示在首页）
            </label>

            <label className="flex items-center gap-2 text-sm text-brand-700">
              <input
                type="checkbox"
                checked={editing.active !== false}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
              />
              上架销售（取消勾选则店铺不展示该商品）
            </label>

            <div className="flex justify-end gap-3 pt-2 border-t border-brand-100">
              <button
                className="px-4 py-2 rounded-full border border-brand-300 text-brand-700"
                onClick={() => setEditing(null)}
              >
                取消
              </button>
              <button
                className="px-5 py-2 rounded-full bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-50"
                disabled={saving}
                onClick={save}
              >
                {saving ? '保存中…' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
