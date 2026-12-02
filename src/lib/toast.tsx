import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

const ToastCtx = createContext<(msg: string) => void>(() => {});

/** 轻量提示条：加购、保存等操作的即时反馈 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState('');
  const timer = useRef<number | null>(null);

  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(''), 2600);
  }, []);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-6 z-50 px-5 py-3 rounded-full bg-brand-900/92 text-white text-sm shadow-xl max-w-[90vw] text-center"
        >
          {msg}
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function useToast(): (msg: string) => void {
  return useContext(ToastCtx);
}
