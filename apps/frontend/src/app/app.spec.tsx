import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './app';

describe('App', () => {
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
});
