import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

export type Profile = {
  id: string;
  name: string;
  first_name: string;
  last_name: string;
  referrer_code: string;
  email: string;
  phone: string;
  business: string;
  role: 'user' | 'admin';
  status: 'pending' | 'approved' | 'declined' | 'suspended';
  business_id: string | null;
  logo_url: string | null;
  push_token: string | null;
  trade_role: string | null;
};

// Legacy shape used throughout the app — kept for compatibility
export type User = {
  name: string;
  email: string;
  role: string;
  business: string;
};

type AuthContextType = {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (data: SignUpData) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

type SignUpData = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  business: string;
  phone: string;
  tradeRole?: string;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  session: null,
  loading: true,
  isPasswordRecovery: false,
  clearPasswordRecovery: () => {},
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (!data) return;

    // Backfill referrer_code for existing accounts that predate the split-name signup
    if (!data.referrer_code) {
      const prefix = data.name
        ? data.name.replace(/\s+/g, '').slice(0, 2).toUpperCase()
        : 'XX';
      const digits = String(Math.floor(1000 + Math.random() * 9000));
      const referrer_code = `${prefix}${digits}`;
      await supabase.from('profiles').update({ referrer_code }).eq('id', userId);
      data.referrer_code = referrer_code;
    }

    if (data.status === 'suspended') {
      await supabase.auth.signOut();
      return;
    }
    setProfile(data as Profile);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) fetchProfile(session.user.id);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return { error: null };
  };

  const signUp = async ({ email, password, firstName, lastName, business, phone, tradeRole }: SignUpData) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: error.message };

    if (data.user) {
      const initials = `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();
      const digits = String(Math.floor(1000 + Math.random() * 9000));
      const referrer_code = `${initials}${digits}`;
      const name = `${firstName} ${lastName}`.trim();

      const { error: profileError } = await supabase.from('profiles').insert({
        id: data.user.id,
        email,
        name,
        first_name: firstName,
        last_name: lastName,
        referrer_code,
        business,
        phone,
        role: 'user',
        status: 'pending',
        business_id: null,
        trade_role: tradeRole || null,
      });
      if (profileError) return { error: profileError.message };
      await fetchProfile(data.user.id);
    }
    return { error: null };
  };

  const clearPasswordRecovery = () => setIsPasswordRecovery(false);

  const refreshProfile = async () => {
    const { data: { session: s } } = await supabase.auth.getSession();
    if (s?.user) await fetchProfile(s.user.id);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  // Map profile → legacy User shape used throughout the app
  const user: User | null = profile
    ? { name: profile.name, email: profile.email, role: profile.role, business: profile.business }
    : null;

  return (
    <AuthContext.Provider value={{ user, profile, session, loading, isPasswordRecovery, clearPasswordRecovery, signIn, signUp, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
