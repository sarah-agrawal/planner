import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { TripProvider } from '../context/TripContext';
import { errorMessage, supabase, unwrap } from '../lib/supabase';
import App from '../App';

export default function AuthGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [signingUp, setSigningUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const client = supabase;

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, [client]);

  if (session === undefined) return <main className="page-wrap empty-state" role="status">Checking your session…</main>;
  if (session) return <TripProvider key={session.user.id} user={session.user}><App /></TripProvider>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const credentials = { email: String(form.get('email')).trim(), password: String(form.get('password')) };
    setMessage('');
    setError('');
    setBusy(true);
    try {
      if (signingUp) {
        const data = unwrap(await client.auth.signUp({ ...credentials, options: { data: { full_name: String(form.get('name')).trim() } } }));
        if (!data.session) setMessage('Check your email to confirm your account, then sign in.');
      } else {
        const { error: signInError } = await client.auth.signInWithPassword(credentials);
        if (signInError) throw signInError;
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return <main className="page-wrap auth-page">
    <form className="card create-form form-stack" onSubmit={submit}>
      <h1>{signingUp ? 'Create your Planner account' : 'Sign in to Planner'}</h1>
      {signingUp && <label className="field">Name<input name="name" required autoComplete="name" /></label>}
      <label className="field">Email<input type="email" name="email" required autoComplete="email" /></label>
      <label className="field">Password<input type="password" name="password" required minLength={signingUp ? 6 : undefined} autoComplete={signingUp ? 'new-password' : 'current-password'} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <div className="form-actions">
        <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => { setSigningUp(!signingUp); setError(''); setMessage(''); }}>
          {signingUp ? 'Back to sign in' : 'Create account'}
        </button>
        <button className="btn btn-primary" disabled={busy}>{signingUp ? 'Sign up' : 'Sign in'}</button>
      </div>
    </form>
  </main>;
}
