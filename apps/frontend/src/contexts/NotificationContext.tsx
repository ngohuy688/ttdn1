import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  variant: ToastVariant;
  message: string;
}

export interface BannerNotice {
  variant: 'warning' | 'error';
  message: string;
}

export interface NotificationContextValue {
  toasts: ToastItem[];
  banner: BannerNotice | null;
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
  notifyInfo: (message: string) => void;
  dismissToast: (id: number) => void;
  showBanner: (banner: BannerNotice) => void;
  clearBanner: () => void;
}

const MAX_TOASTS = 3;
const DEFAULT_DURATION_MS = 3500;
const ERROR_DURATION_MS = 5000;

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [banner, setBanner] = useState<BannerNotice | null>(null);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (variant: ToastVariant, message: string) => {
      const trimmed = message.trim();
      if (!trimmed) return;

      const id = nextIdRef.current++;
      const duration =
        variant === 'error' ? ERROR_DURATION_MS : DEFAULT_DURATION_MS;

      setToasts((prev) => {
        const deduped = prev.filter(
          (item) => !(item.variant === variant && item.message === trimmed),
        );
        const next = [...deduped, { id, variant, message: trimmed }];
        if (next.length > MAX_TOASTS) {
          const evicted = next.splice(0, next.length - MAX_TOASTS);
          evicted.forEach((item) => {
            const timer = timersRef.current.get(item.id);
            if (timer !== undefined) {
              window.clearTimeout(timer);
              timersRef.current.delete(item.id);
            }
          });
        }
        return next;
      });

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
      timersRef.current.set(id, timer);
    },
    [],
  );

  const notifySuccess = useCallback(
    (message: string) => pushToast('success', message),
    [pushToast],
  );
  const notifyError = useCallback(
    (message: string) => pushToast('error', message),
    [pushToast],
  );
  const notifyInfo = useCallback(
    (message: string) => pushToast('info', message),
    [pushToast],
  );
  const showBanner = useCallback((next: BannerNotice) => setBanner(next), []);
  const clearBanner = useCallback(() => setBanner(null), []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    function handleOffline() {
      setBanner({
        variant: 'warning',
        message: 'You are offline. Changes cannot be saved right now.',
      });
    }
    function handleOnline() {
      setBanner(null);
      pushToast('info', 'Back online.');
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      handleOffline();
    }

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [pushToast]);

  const value = useMemo(
    () => ({
      toasts,
      banner,
      notifySuccess,
      notifyError,
      notifyInfo,
      dismissToast,
      showBanner,
      clearBanner,
    }),
    [
      toasts,
      banner,
      notifySuccess,
      notifyError,
      notifyInfo,
      dismissToast,
      showBanner,
      clearBanner,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      'useNotification must be used within a NotificationProvider',
    );
  }
  return ctx;
}
