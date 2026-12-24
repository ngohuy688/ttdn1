import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBanner } from '../components/StatusBanner';
import { ToastContainer } from '../components/ToastContainer';
import { NotificationProvider, useNotification } from './NotificationContext';

function TestHarness() {
  const { notifySuccess, notifyError } = useNotification();
  return (
    <div>
      <button type="button" onClick={() => notifySuccess('Profile updated.')}>
        Trigger success
      </button>
      <button type="button" onClick={() => notifyError('Save failed.')}>
        Trigger error
      </button>
    </div>
  );
}

describe('Notifications', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows and auto-dismisses toast notifications', () => {
    vi.useFakeTimers();
    render(
      <NotificationProvider>
        <TestHarness />
        <ToastContainer />
      </NotificationProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger success' }));
    expect(screen.getByRole('status').textContent).toContain(
      'Profile updated.',
    );

    act(() => {
      vi.advanceTimersByTime(3600);
    });
    expect(screen.queryByText('Profile updated.')).toBeNull();
  });

  it('allows manually dismissing an error toast', () => {
    render(
      <NotificationProvider>
        <TestHarness />
        <ToastContainer />
      </NotificationProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger error' }));
    expect(screen.getByRole('alert').textContent).toContain('Save failed.');

    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss notification' }),
    );
    expect(screen.queryByText('Save failed.')).toBeNull();
  });

  it('shows offline banner and clears it when back online', () => {
    render(
      <NotificationProvider>
        <StatusBanner />
        <ToastContainer />
      </NotificationProvider>,
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('alert').textContent).toContain('offline');

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText(/offline/i)).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Back online.');
  });

  it('handles confirm, cancel, and Escape key in ConfirmModal', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmModal
        open
        title="Remove cover image?"
        message="Your current cover background will be removed."
        confirmLabel="Remove"
        danger
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
