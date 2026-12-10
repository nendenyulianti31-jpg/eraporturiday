import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'erapor.session.token';
const ADMIN_BACKUP_KEY = 'erapor.session.admin.backup';

function readStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

function readBackupToken() {
  return localStorage.getItem(ADMIN_BACKUP_KEY) || sessionStorage.getItem(ADMIN_BACKUP_KEY);
}

function usesPersistentStorage() {
  return Boolean(localStorage.getItem(TOKEN_KEY) || localStorage.getItem(ADMIN_BACKUP_KEY));
}

function storeToken(token, rememberMe) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  (rememberMe ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

function storeAdminBackup(token, rememberMe) {
  localStorage.removeItem(ADMIN_BACKUP_KEY);
  sessionStorage.removeItem(ADMIN_BACKUP_KEY);
  (rememberMe ? localStorage : sessionStorage).setItem(ADMIN_BACKUP_KEY, token);
}

function clearStoredSessions() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ADMIN_BACKUP_KEY);
  sessionStorage.removeItem(ADMIN_BACKUP_KEY);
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
      } catch (currentError) {
        const backupToken = readBackupToken();
        if (backupToken) {
          try {
            const backupResult = await api.me(backupToken);
            if (active) {
              const rememberMe = usesPersistentStorage();
              storeToken(backupToken, rememberMe);
              localStorage.removeItem(ADMIN_BACKUP_KEY);
              sessionStorage.removeItem(ADMIN_BACKUP_KEY);
              setToken(backupToken);
              setUser(backupResult.user);
            }
          } catch {
            clearStoredSessions();
            if (active) {
              setToken(null);
              setUser(null);
            }
          }
        } else {
          clearStoredSessions();
          if (active) {
            setToken(null);
            setUser(null);
          }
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
    clearStoredSessions();
    storeToken(result.token, rememberMe);
    setUser(result.user);
    setToken(result.token);
    return result.user;
  }, []);

  const switchAccess = useCallback(async (targetUserId, pin) => {
    if (!user?.roles?.includes('ADMIN') || user?.isSwitchedAccess) {
      throw new Error('Hanya sesi Admin asli yang dapat memulai Tukar Akses.');
    }
    const rememberMe = usesPersistentStorage();
    const result = await api.startAdminSwitchAccess(targetUserId, pin, token);
    storeAdminBackup(token, rememberMe);
    storeToken(result.token, rememberMe);
    setUser(result.user);
    setToken(result.token);
    return result.user;
  }, [token, user]);

  const returnToAdmin = useCallback(async () => {
    const rememberMe = usesPersistentStorage();
    try {
      const result = await api.endAdminSwitchAccess(token);
      storeToken(result.token, rememberMe);
      localStorage.removeItem(ADMIN_BACKUP_KEY);
      sessionStorage.removeItem(ADMIN_BACKUP_KEY);
      setUser(result.user);
      setToken(result.token);
      return result.user;
    } catch (switchError) {
      const backupToken = readBackupToken();
      if (!backupToken) throw switchError;
      const backupResult = await api.me(backupToken);
      storeToken(backupToken, rememberMe);
      localStorage.removeItem(ADMIN_BACKUP_KEY);
      sessionStorage.removeItem(ADMIN_BACKUP_KEY);
      setUser(backupResult.user);
      setToken(backupToken);
      return backupResult.user;
    }
  }, [token]);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    await api.changePassword(currentPassword, newPassword, token);
    setUser((current) => current ? { ...current, mustChangePassword: false } : current);
  }, [token]);

  const logout = useCallback(async () => {
    const currentToken = token;
    const backupToken = readBackupToken();
    clearStoredSessions();
    setUser(null);
    setToken(null);
    const tokens = Array.from(new Set([currentToken, backupToken].filter(Boolean)));
    await Promise.all(tokens.map(async (storedToken) => {
      try { await api.logout(storedToken); } catch { /* Sesi lokal tetap dihapus. */ }
    }));
  }, [token]);

  const value = useMemo(() => ({
    token, user, loading, login, logout, changePassword, switchAccess, returnToAdmin
  }), [token, user, loading, login, logout, changePassword, switchAccess, returnToAdmin]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return value;
}
