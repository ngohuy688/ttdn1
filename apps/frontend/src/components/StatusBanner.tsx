import { useNotification } from '../contexts/NotificationContext';

export function StatusBanner() {
  const { banner, clearBanner } = useNotification();

  if (!banner) return null;

  return (
    <div
      className={`status-banner status-banner-${banner.variant}`}
      role="alert"
    >
      <span>{banner.message}</span>
      <button
        className="status-banner-close"
        type="button"
        onClick={clearBanner}
        aria-label="Dismiss banner"
      >
        ×
      </button>
    </div>
  );
}
