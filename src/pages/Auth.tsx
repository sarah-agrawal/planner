import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function Auth() {
  const navigate = useNavigate();

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError('');
    setMessage('');

    try {
      if (isSignUp) {
        const { data, error: signUpError } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/login`,
            },
          });

        if (signUpError) throw signUpError;

        if (data.session) {
          navigate('/trips/new', { replace: true });
        } else {
          setMessage(
            'Please check your email for a confirmation link before signing in.'
          );
        }
      } else {
        const { error: loginError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (loginError) throw loginError;

        navigate('/trips/new', { replace: true });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Authentication failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    setError('');
    setMessage('');

    if (!email.trim()) {
      setError('Please enter your email address first.');
      return;
    }

    if (loading) return;

    setLoading(true);

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/reset-password`,
          }
        );

      if (resetError) throw resetError;

      setMessage(
        'If an account exists with this email, you will receive a password reset link.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send password reset email.'
      );
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setIsSignUp((previous) => !previous);
    setError('');
    setMessage('');
    setPassword('');
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-logo">
          Planner
        </div>

        <h1>
          {isSignUp ? 'Create an Account' : 'Welcome Back!'}
        </h1>

        <p className="auth-subtitle">
          {isSignUp
            ? 'Sign up to start planning trips with friends.'
            : 'Sign in to continue planning your adventures.'}
        </p>

        <form
          onSubmit={handleSubmit}
          className="auth-form"
        >
          <label htmlFor="auth-email">
            Email Address
          </label>

          <input
            id="auth-email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label htmlFor="auth-password">
            Password
          </label>

          <input
            id="auth-password"
            type="password"
            placeholder="Enter your password"
            autoComplete={
              isSignUp
                ? 'new-password'
                : 'current-password'
            }
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {!isSignUp && (
            <button
              type="button"
              className="forgot-password"
              onClick={handleForgotPassword}
              disabled={loading}
            >
              Forgot Password?
            </button>
          )}

          {error && (
            <p
              className="auth-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {message && (
            <p
              className="auth-success"
              role="status"
            >
              {message}
            </p>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? 'Please wait...'
              : isSignUp
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>

        <p className="auth-footer">
          {isSignUp
            ? 'Already have an account?'
            : "Don't have an account?"}

          <button
            type="button"
            onClick={switchMode}
            disabled={loading}
          >
            {isSignUp ? 'Sign In' : 'Sign Up'}
          </button>
        </p>
      </section>
    </main>
  );
}
