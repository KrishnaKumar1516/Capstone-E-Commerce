import { Button, Spinner, Text } from '@fluentui/react-components';
import {
  ArrowLeftRegular,
  DarkThemeRegular,
  LightbulbRegular,
  LockClosedRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useAuth } from './auth/AuthContext';
import { AuthProvider } from './auth/AuthContext';
import { AuditPage } from './pages/AuditPage';
import { DashboardPage } from './pages/DashboardPage';
import { StoryDetailPage } from './pages/StoryDetailPage';
import { StoryIntakePage } from './pages/StoryIntakePage';
import { useThemeMode } from './theme';

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="auth-loading">
        <Spinner label="Restoring your workspace" />
        <Text>Loading Northstar SDLC…</Text>
      </div>
    );
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route path="/" element={user ? <AppShell /> : <Navigate to="/login" replace />}>
        <Route index element={<DashboardPage />} />
        <Route path="stories/new" element={<StoryIntakePage />} />
        <Route path="stories/:storyId" element={<StoryDetailPage />} />
        <Route path="audit" element={<AuditPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function LoginPage() {
  const { login, error: sessionError } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('alex.morgan@northstar.example');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.includes('@') || password.length < 8) {
      setError('Enter a valid work email and a password of at least 8 characters.');
      return;
    }
    setSaving(true);
    try {
      await login({ email, password });
      navigate('/', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to sign in.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthPage title="Welcome back" subtitle="Sign in to your delivery workspace.">
      {(error || sessionError) && (
        <div className="auth-error" role="alert">
          {error ?? sessionError}
        </div>
      )}
      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="auth-label" htmlFor="login-email">
          Work email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label className="auth-label" htmlFor="login-password">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button appearance="primary" type="submit" disabled={saving}>
          {saving ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <div className="auth-footnote">
        <LockClosedRegular />
        <Text size={200}>Demo password: Northstar2026!</Text>
      </div>
      <Button
        appearance="secondary"
        className="create-account-button"
        onClick={() => navigate('/register')}
      >
        Create account
      </Button>
    </AuthPage>
  );
}

function RegisterPage() {
  const { createAccount } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError('Enter your name to create an account.');
    if (!email.includes('@')) return setError('Enter a valid work email.');
    if (password.length < 8) return setError('Use a password with at least 8 characters.');
    if (password !== confirmation) return setError('The passwords do not match.');
    setSaving(true);
    try {
      await createAccount({ name, email, password });
      setSuccess(true);
      window.setTimeout(() => navigate('/', { replace: true }), 700);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create your account.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AuthPage title="Create your account" subtitle="Set up your Northstar workspace identity.">
      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="auth-success" role="status">
          Account created. Opening your workspace…
        </div>
      )}
      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="auth-label" htmlFor="register-name">
          Full name
        </label>
        <input
          id="register-name"
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <label className="auth-label" htmlFor="register-email">
          Work email
        </label>
        <input
          id="register-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label className="auth-label" htmlFor="register-password">
          Password
        </label>
        <input
          id="register-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <label className="auth-label" htmlFor="register-confirm">
          Confirm password
        </label>
        <input
          id="register-confirm"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        <Button appearance="primary" type="submit" disabled={saving || success}>
          {saving ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <Button appearance="subtle" icon={<ArrowLeftRegular />} onClick={() => navigate('/login')}>
        Back to sign in
      </Button>
    </AuthPage>
  );
}

function AuthPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { mode, toggle } = useThemeMode();
  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/" className="brand-lockup">
          <span className="brand-mark">N</span>
          <span className="brand-title">
            Northstar <span>SDLC</span>
          </span>
        </Link>
        <Button
          appearance="subtle"
          icon={mode === 'light' ? <DarkThemeRegular /> : <LightbulbRegular />}
          aria-label="Toggle color theme"
          onClick={toggle}
        />
      </div>
      <div className="auth-layout">
        <section className="auth-intro">
          <Text className="hero-eyebrow">COMMERCE DELIVERY WORKSPACE</Text>
          <h1>Move ideas forward with confidence.</h1>
          <p>
            Bring every story, stage decision, and delivery artifact into one auditable workflow.
          </p>
        </section>
        <section className="auth-card">
          <Text className="auth-eyebrow">NORTHSTAR SDLC</Text>
          <h2>{title}</h2>
          <p>{subtitle}</p>
          {children}
        </section>
      </div>
      <Text className="auth-copyright">Northstar SDLC · Secure delivery workspace</Text>
    </div>
  );
}

export function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Loading" />;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}
