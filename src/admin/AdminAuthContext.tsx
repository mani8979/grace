import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { apiRequest } from './adminApi';

export type AdminRole = 'Super Admin' | 'Admin' | 'Editor';

export interface AdminUserSession {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  lastLoginAt?: string | null;
}

interface AdminAuthContextValue {
  user: AdminUserSession | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AdminUserSession>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [user, setUser] = useState<AdminUserSession | null>(null);
  const [loading, setLoading] = useState<boolean>(isAdminRoute);
  const checkedRef = useRef<boolean>(false);

  const refreshSession = useCallback(async () => {
    checkedRef.current = true;
    setLoading(true);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const data = await apiRequest<{ user: AdminUserSession }>('/api/admin/auth/me');
        setUser(data.user);
        setLoading(false);
        return;
      } catch (err) {
        const status = (err as Error & { status?: number })?.status;
        if (status === 401 || status === 403 || attempt === 2) {
          if (status === 401 || status === 403) {
            setUser(null);
          }
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 450));
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdminRoute && !checkedRef.current) {
      void refreshSession();
    } else if (!isAdminRoute && loading) {
      setLoading(false);
    }
  }, [isAdminRoute, loading, refreshSession]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ user: AdminUserSession }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    checkedRef.current = true;
    setUser(data.user);
    setLoading(false);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/admin/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  };

  const effectiveLoading = loading || (isAdminRoute && !checkedRef.current && !user);

  return (
    <AdminAuthContext.Provider
      value={{ user, loading: effectiveLoading, login, logout, refreshSession }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}
