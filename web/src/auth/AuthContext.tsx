import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredTokens, setStoredTokens } from '../api/client';
import type { TokenResponse, User } from '../api/types';
import { useI18n } from '../i18n/I18nContext';

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  setSession: (data: TokenResponse) => void;
  refreshProfile: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setLang } = useI18n();
  const [user, setUser] = useState<User | null>(() => getStoredTokens()?.user ?? null);
  const [accessToken, setAccessToken] = useState<string | null>(
    () => getStoredTokens()?.access_token ?? null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredTokens()?.access_token));

  const setSession = useCallback(
    (data: TokenResponse) => {
      setStoredTokens({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        user: data.user,
      });
      setUser(data.user);
      setAccessToken(data.access_token);
      if (data.user.preferred_language === 'mr' || data.user.preferred_language === 'en') {
        setLang(data.user.preferred_language);
      }
    },
    [setLang],
  );

  const logout = useCallback(() => {
    setStoredTokens(null);
    setUser(null);
    setAccessToken(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const me = await api.getMe();
      const existing = getStoredTokens();
      if (existing) {
        setStoredTokens({ ...existing, user: me });
      }
      setUser(me);
    } catch {
      logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (getStoredTokens()?.access_token) {
      void refreshProfile();
    } else {
      setIsLoading(false);
    }
  }, [refreshProfile]);

  return (
    <AuthContext.Provider
      value={{ user, accessToken, isLoading, setSession, refreshProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
