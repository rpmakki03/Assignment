import { useState, type FormEvent } from 'react';
import type { Credentials } from '../types';

interface LoginProps {
  error: string | null;
  busy: boolean;
  onLogin: (credentials: Credentials) => Promise<void>;
}

export function Login({ error, busy, onLogin }: LoginProps) {
  const [username, setUsername] = useState('student');
  const [password, setPassword] = useState('student123');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void onLogin({ username: username.trim(), password });
  };

  return (
    <main className="login-page">
      <div className="card login-card">
        <span className="eyebrow">Campus Services</span>
        <h1>Campus Issue Tracker</h1>
        <p className="muted">Sign in with your campus account to report and track issues.</p>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              value={username}
              autoComplete="username"
              onChange={(event) => setUsername(event.target.value)}
              required
              disabled={busy}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={busy}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="demo-hint">
          Demo accounts: <code>student / student123</code> (report &amp; update),{' '}
          <code>admin / admin123</code> (also delete).
        </p>
      </div>
    </main>
  );
}
