import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../services/api';
import { tokenStorage } from '../services/token-storage';
import { App } from './app';

describe('App', () => {
  afterEach(() => {
    tokenStorage.clear();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
    vi.restoreAllMocks();
  });

  it('opens user menu on home page and navigates to standalone login page', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const userMenuBtn = await screen.findByRole('button', {
      name: /user menu/i,
    });
    fireEvent.click(userMenuBtn);

    const loginItem = await screen.findByRole('menuitem', { name: /log in/i });
    fireEvent.click(loginItem);

    expect(
      await screen.findByRole('button', { name: /continue with google/i }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /user menu/i })).toBeNull();
  });

  it('redirects unauthenticated /profile to /login', async () => {
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('button', { name: /continue with google/i }),
    ).toBeTruthy();
  });

  it('reads OAuth tokens from hash, strips URL immediately, exchanges for internal JWTs, and signs in', async () => {
    sessionStorage.setItem(
      'myorg.oauth.state',
      JSON.stringify({ state: 'csrf_123', redirectPath: '/' }),
    );
    window.history.replaceState(
      null,
      '',
      '/auth/callback#access_token=oauth_acc&id_token=oauth_id&state=csrf_123',
    );

    const oauthLoginSpy = vi.spyOn(apiClient, 'oauthLogin').mockResolvedValue({
      user: {
        id: 'usr_1',
        provider: 'google',
        providerId: 'google_sub_1',
        email: 'demo@example.com',
        displayName: 'Demo User',
        avatarUrl: null,
        coverUrl: null,
        role: 'USER',
        isActive: true,
        lastLoginAt: '2026-01-01T00:00:00.000Z',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      isNewUser: true,
      tokens: {
        accessToken: 'internal.access.jwt',
        refreshToken: 'internal.refresh.jwt',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });

    render(
      <MemoryRouter initialEntries={['/auth/callback']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(oauthLoginSpy).toHaveBeenCalledWith({
        accessToken: 'oauth_acc',
        idToken: 'oauth_id',
      });
    });

    // Tokens must be immediately removed from browser URL hash
    expect(window.location.hash).toBe('');
    expect(tokenStorage.getTokens()).toEqual({
      accessToken: 'internal.access.jwt',
      refreshToken: 'internal.refresh.jwt',
    });
    expect(await screen.findByText('Demo User')).toBeTruthy();
  });
});
