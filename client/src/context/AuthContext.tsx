import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'GUEST' | 'HOST' | 'ADMIN' | 'SUPER_ADMIN';
  isHost?: boolean;
  avatarUrl?: string | null;
  isVerified?: boolean;
  hostProfile?: {
    id: string;
    displayName: string;
    kycStatus: string;
  } | null;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  loginWithFirebaseIdToken: (idToken: string, fullName?: string) => Promise<User>;
  register: (data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const res = await api<{ user: User }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api<{ user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(res.user);
    return res.user;
  };

  const loginWithFirebaseIdToken = async (idToken: string, fullName?: string) => {
    const res = await api<{ user: User }>('/api/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({ idToken, fullName }),
    });
    setUser(res.user);
    return res.user;
  };

  const register = async (data: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) => {
    const res = await api<{ user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, refreshUser, login, loginWithFirebaseIdToken, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
