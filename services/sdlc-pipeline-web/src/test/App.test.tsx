import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../api';
import { AuthProvider } from '../auth/AuthContext';
import { AppRoutes } from '../App';
import { ThemeProvider } from '../theme';

function renderWorkspace(path = '/') {
  return render(
    <ThemeProvider>
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        initialEntries={[path]}
      >
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('Northstar frontend', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('opens on the seeded dashboard and displays the planned stories', async () => {
    renderWorkspace();
    expect(await screen.findByRole('heading', { name: 'Pipeline dashboard' })).toBeInTheDocument();
    expect(await screen.findByText(/Checkout recovery/)).toBeInTheDocument();
    expect(await screen.findByText(/Return eligibility/)).toBeInTheDocument();
    expect(await screen.findByText(/Live inventory alert/)).toBeInTheDocument();
  });

  it('shows a retryable error when the stories request fails', async () => {
    vi.spyOn(api, 'listStories').mockRejectedValueOnce(new Error('Service unavailable.'));
    renderWorkspace();
    expect(await screen.findByText('Service unavailable.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('renders the empty-state illustration and create-story action', async () => {
    window.localStorage.setItem('previewState', 'empty');
    renderWorkspace();
    expect(
      await screen.findByRole('heading', { name: 'No stories in the pipeline' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create your first story' })).toBeInTheDocument();
  });

  it('redirects a logged-out user from protected workspace pages', async () => {
    window.localStorage.setItem('northstar-session', 'logged-out');
    renderWorkspace('/audit');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('validates story intake before calling create story', async () => {
    const user = userEvent.setup();
    const createStory = vi.spyOn(api, 'createStory');
    renderWorkspace('/stories/new');
    await screen.findByRole('heading', { name: 'Story intake' });
    const criteria = screen.getByPlaceholderText(/What must be true when this story is complete/);
    await user.clear(criteria);
    await user.click(screen.getByRole('button', { name: 'Start SDLC workflow' }));
    expect(
      await screen.findByText('Add acceptance criteria with at least 20 characters.'),
    ).toBeInTheDocument();
    expect(createStory).not.toHaveBeenCalled();
    expect(screen.getByText(/Preview mode uses local data only/)).toBeInTheDocument();
  });

  it('allows sign out, exposes account creation, and signs back in', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await screen.findByRole('heading', { name: 'Pipeline dashboard' });
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to sign in' }));
    await user.type(screen.getByLabelText('Password'), 'incorrect-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'Northstar2026!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Pipeline dashboard' })).toBeInTheDocument();
  });

  it('validates and creates a local account from the registration page', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await screen.findByRole('heading', { name: 'Pipeline dashboard' });
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.click(await screen.findByRole('button', { name: 'Create account' }));
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter your name to create an account.',
    );
    await user.type(screen.getByLabelText('Full name'), 'Jordan Lee');
    await user.type(screen.getByLabelText('Work email'), 'jordan.lee@example.com');
    await user.type(screen.getByLabelText('Password'), 'Pipeline2026!');
    await user.type(screen.getByLabelText('Confirm password'), 'Pipeline2026!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Pipeline dashboard' })).toBeInTheDocument();
  });

  it('shows an audit trail with the approved sample events', async () => {
    renderWorkspace('/audit');
    const table = await screen.findByRole('table', { name: 'Audit events' });
    expect(within(table).getByText('Acceptance criteria complete')).toBeInTheDocument();
    expect(within(table).getByText('feature/us-284-checkout-recovery')).toBeInTheDocument();
  });
});
