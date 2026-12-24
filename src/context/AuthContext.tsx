import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser, SignUpInput } from '../lib/types';
import { getApi } from '../services/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAdmin: boolean;
  signIn: (phone: string, password: string, remember: boolean) => Promise<AuthUser>;
  signUp: (input: SignUpInput) => Promise<AuthUser>;
  signOut: () => Promise<void>;
  updatePassword: (current: string, next: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const api = getApi();

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const service = await api;
        const current = await service.auth.getSession();
        if (active) setUser(current);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    void (async () => {
      const service = await api;
      service.auth.onChange((next) => setUser(next));
    })();
    return () => {
      active = false;
    };
  }, [api]);

  const signIn = useCallback(
    async (phone: string, password: string, remember: boolean) => {
      const service = await api;
      const next = await service.auth.signIn(phone, password, remember);
      setUser(next);
      return next;
    },
    [api],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const service = await api;
      const next = await service.auth.signUp(input);
      setUser(next);
      return next;
    },
    [api],
  );

  const signOut = useCallback(async () => {
    const service = await api;
    await service.auth.signOut();
    setUser(null);
  }, [api]);

  const updatePassword = useCallback(
    async (current: string, next: string) => {
      const service = await api;
      await service.auth.updatePassword(current, next);
    },
    [api],
  );

  const refresh = useCallback(async () => {
    const service = await api;
    const next = await service.auth.getSession();
    setUser(next);
  }, [api]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAdmin: user?.role === 'admin',
      signIn,
      signUp,
      signOut,
      updatePassword,
      refresh,
    }),
    [user, loading, signIn, signUp, signOut, updatePassword, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  return context;
}
