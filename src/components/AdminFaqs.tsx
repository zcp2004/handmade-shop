import { useEffect, useState } from 'react';
import { data, DEFAULT_FAQS } from '../lib/data';
import { useToast } from '../lib/toast';
import type { Faq } from '../lib/types';

/** 常见问题管理：增删改排序，前台 FAQ 页实时生效 */
export default function AdminFaqs() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // 正在编辑的行：{ id: '' } 表示新增
  const [draft, setDraft] = useState<{ id: string; question: string; answer: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function reload() {
    setLoading(true);
    setError('');
    try {
      setFaqs(await data.listFaqs());
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startEdit(f?: Faq) {
    setDraft(f ? { id: f.id, question: f.question, answer: f.answer } : { id: '', question: '', answer: '' });
    setError('');
  }

  async function save() {
    if (!draft) return;
    const question = draft.question.trim();
    const answer = draft.answer.trim();
    if (!question || !answer) {
      setError('问题和答案都要填');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const next = draft.id
        ? faqs.map((f) => (f.id === draft.id ? { ...f, question, answer } : f))
        : [...faqs, { id: crypto.randomUUID(), question, answer, sort: faqs.length + 1 } as Faq];
      await data.saveFaq({ id: draft.id || undefined, question, answer, sort: faqs.length + 1 });
      setFaqs(next);
      setDraft(null);
      toast(draft.id ? '已保存' : '已添加常见问题');
      // 重新拉取，保证 id / 排序与数据库一致
      void reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function remove(f: Faq) {
    if (!confirm(`删除这条常见问题？\n\n${f.question}`)) return;
    setBusy(true);
    try {
      await data.deleteFaq(f.id);
      setFaqs((prev) => prev.filter((x) => x.id !== f.id));
      toast('已删除');
    } catch (e) {
      setError(e instanceof Error ? e.message : '删除失败');
    } finally {
      setBusy(false);
    }
  }

  /** 上移一位（前台按 sort 升序显示） */
  async function move(f: Faq, dir: -1 | 1) {
    const idx = faqs.findIndex((x) => x.id === f.id);
    const swap = faqs[idx + dir];
    if (!swap) return;
    const next = [...faqs];
    [next[idx], next[idx + dir]] = [next[idx + dir], next[idx]];
    setFaqs(next);
    try {
      await Promise.all(
        next.map((x, i) => data.saveFaq({ id: x.id, question: x.question, answer: x.answer, sort: i + 1 })),
      );
    } catch {
      void reload();
    }
  }

  async function restoreDefaults() {
    if (!confirm('把常见问题恢复成内置的 8 条？当前自定义的会被覆盖。')) return;
    setBusy(true);
    try {
      for (const f of faqs) await data.deleteFaq(f.id);
      const seeded: Faq[] = DEFAULT_FAQS.map((f, i) => ({ ...f, id: `faq-${i + 1}` }));
      for (const f of DEFAULT_FAQS)
        await data.saveFaq({ question: f.question, answer: f.answer, sort: f.sort });
      setFaqs(seeded);
      toast('已恢复内置常见问题');
      void reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : '恢复失败');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-12 text-center text-brand-500">加载中…</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h2 className="font-display text-lg font-bold text-brand-900">常见问题</h2>
        <button
          onClick={() => startEdit()}
          className="px-4 py-2 rounded-full bg-brand-700 text-white text-sm hover:bg-brand-800"
        >
          ＋ 添加问题
        </button>
        <button
          onClick={restoreDefaults}
          disabled={busy}
          className="px-3 py-2 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100 disabled:opacity-50"
        >
          恢复内置 8 条
        </button>
        <span className="text-xs text-brand-400">共 {faqs.length} 条 · 前台 FAQ 页实时生效</span>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {draft && (
        <div className="mb-4 bg-white border border-brand-300 rounded-2xl p-4 space-y-3">
          <label className="block text-sm">
            <span className="text-brand-700">问题</span>
            <input
              autoFocus
              value={draft.question}
              onChange={(e) => setDraft({ ...draft, question: e.target.value })}
              maxLength={200}
              placeholder="例如：怎么下单？"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
          </label>
          <label className="block text-sm">
            <span className="text-brand-700">答案</span>
            <textarea
              value={draft.answer}
              onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
              maxLength={2000}
              rows={4}
              placeholder="给顾客的完整回答…"
              className="mt-1 w-full px-3 py-2.5 rounded-xl border border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400 leading-relaxed"
            />
          </label>
          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={busy}
              className="px-5 py-2 rounded-full bg-brand-700 text-white text-sm hover:bg-brand-800 disabled:opacity-50"
            >
              {busy ? '保存中…' : '保存'}
            </button>
            <button
              onClick={() => setDraft(null)}
              className="px-5 py-2 rounded-full border border-brand-300 text-sm text-brand-700 hover:bg-brand-100"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {faqs.length === 0 && !draft && (
        <p className="py-10 text-center text-brand-500">还没有常见问题，点「添加问题」新建。</p>
      )}

      <ol className="space-y-3">
        {faqs.map((f, i) => (
          <li key={f.id} className="bg-white border border-brand-200 rounded-2xl p-4">
            <div className="flex items-start gap-2">
              <span className="w-6 h-6 shrink-0 grid place-items-center rounded-full bg-brand-100 text-brand-700 text-xs font-bold mt-0.5">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-brand-900">{f.question}</p>
                <p className="mt-1 text-sm text-brand-600 leading-relaxed whitespace-pre-wrap">{f.answer}</p>
              </div>
              <div className="shrink-0 flex flex-col sm:flex-row gap-1.5">
                <button
                  onClick={() => move(f, -1)}
                  disabled={i === 0}
                  title="上移"
                  className="px-2 py-1 rounded-lg border border-brand-200 text-brand-600 text-xs hover:bg-brand-50 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  onClick={() => move(f, 1)}
                  disabled={i === faqs.length - 1}
                  title="下移"
                  className="px-2 py-1 rounded-lg border border-brand-200 text-brand-600 text-xs hover:bg-brand-50 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  onClick={() => startEdit(f)}
                  className="px-2.5 py-1 rounded-lg border border-brand-200 text-brand-700 text-xs hover:bg-brand-50"
                >
                  编辑
                </button>
                <button
                  onClick={() => remove(f)}
                  disabled={busy}
                  className="px-2.5 py-1 rounded-lg border border-red-200 text-red-600 text-xs hover:bg-red-50 disabled:opacity-50"
                >
                  删除
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
