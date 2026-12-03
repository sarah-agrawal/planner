import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { TripProvider } from '../context/TripContext';
import { supabase } from '../lib/supabase';
import Auth from '../pages/Auth';
import App from '../App';

export default function AuthGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const client = supabase;

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, [client]);

  if (session === undefined) return <main className="page-wrap empty-state" role="status">Checking your session…</main>;
  if (session) return <TripProvider key={session.user.id} user={session.user}><App /></TripProvider>;
  // Signed out: show the Auth page, which includes sign up and forgot password.
  return <Auth />;
}
