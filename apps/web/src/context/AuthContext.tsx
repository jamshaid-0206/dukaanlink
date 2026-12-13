import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import i18n from '../i18n';
import { tokenStorage } from '../services/api';
import { authService } from '../services/auth.service';
import type { LoginPayload, RegisterPayload, User, UserRole } from '../types/auth';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<{ user: User; message: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const getDashboardPathForRole = (role: UserRole): string => {
  switch (role) {
    case 'retailer':
      return '/retailer';
    case 'wholesaler':
      return '/wholesaler';
    case 'super_admin':
      return '/admin';
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const syncLocale = (account: User | null) => {
    if (account?.preferredLocale && account.preferredLocale !== i18n.language) {
      void i18n.changeLanguage(account.preferredLocale);
    }
  };

  const refreshUser = useCallback(async () => {
    const token = tokenStorage.get();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const current = await authService.getCurrentUser();
      setUser(current);
      syncLocale(current);
    } catch {
      tokenStorage.clear();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const { user: loggedInUser } = await authService.login(payload);
    setUser(loggedInUser);
    syncLocale(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<{ user: User; message: string }> => {
      const result = await authService.register(payload);
      setUser(result.user);
      syncLocale(result.user);
      return result;
    },
    []
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authService.logout();
    } catch {
      // Clear local session state even if server token/cookie already expired
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
