import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('devopspulse_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('devopspulse_token')));

  useEffect(() => {
    const token = localStorage.getItem('devopspulse_token');
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then(({ user: freshUser }) => {
        setUser(freshUser);
        localStorage.setItem('devopspulse_user', JSON.stringify(freshUser));
      })
      .catch(() => {
        localStorage.removeItem('devopspulse_token');
        localStorage.removeItem('devopspulse_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const persistSession = useCallback((token, userData) => {
    localStorage.setItem('devopspulse_token', token);
    localStorage.setItem('devopspulse_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const { token, user: userData } = await authApi.login(credentials);
      persistSession(token, userData);
      return userData;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload) => {
      const { token, user: userData } = await authApi.register(payload);
      persistSession(token, userData);
      return userData;
    },
    [persistSession]
  );

  const updateUser = useCallback((updatedUser) => {
    localStorage.setItem('devopspulse_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('devopspulse_token');
    localStorage.removeItem('devopspulse_user');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
