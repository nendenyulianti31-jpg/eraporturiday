import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'erapor.session.token';

function readStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

function storeToken(token, rememberMe) {
  clearStoredToken();
  const storage = rememberMe ? localStorage : sessionStorage;
  storage.setItem(TOKEN_KEY, token);
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const result = await api.me(token);
        if (active) setUser(result.user);
      } catch {
        clearStoredToken();
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, [token]);

  const login = useCallback(async (username, password, rememberMe = false) => {
    const result = await api.login({ username, password });
    storeToken(result.token, rememberMe);
    setUser(result.user);
    setToken(result.token);
    return result.user;
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    await api.changePassword(currentPassword, newPassword, token);
    setUser((current) => current ? { ...current, mustChangePassword: false } : current);
  }, [token]);

  const logout = useCallback(async () => {
    const currentToken = token;
    clearStoredToken();
    setUser(null);
    setToken(null);
    if (currentToken) {
      try { await api.logout(currentToken); } catch { /* Sesi lokal tetap dihapus. */ }
    }
  }, [token]);

  const value = useMemo(() => ({ token, user, loading, login, logout, changePassword }), [token, user, loading, login, logout, changePassword]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return value;
}
