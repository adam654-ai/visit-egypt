import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { repo } from '../data';
import type { Profile, SignUpInput } from '../types';

interface AuthValue {
  profile: Profile | null;
  loading: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<Profile>;
  signUp: (input: SignUpInput) => Promise<Profile>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Parameters<typeof repo.updateProfile>[0]) => Promise<void>;
  refresh: () => Promise<void>;
}
const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setProfile(await repo.getSessionProfile());
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const value = useMemo<AuthValue>(() => ({
    profile, loading,
    isStaff: profile?.role === 'staff' || profile?.role === 'admin',
    isAdmin: profile?.role === 'admin',
    signIn: async (e, p) => { const u = await repo.signIn(e, p); setProfile(u); return u; },
    signUp: async (i) => { const u = await repo.signUp(i); setProfile(u); return u; },
    signOut: async () => { await repo.signOut(); setProfile(null); },
    updateProfile: async (patch) => { setProfile(await repo.updateProfile(patch)); },
    refresh,
  }), [profile, loading, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
