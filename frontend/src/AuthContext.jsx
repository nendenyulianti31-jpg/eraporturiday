import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'erapor.session.token';
const ADMIN_BACKUP_KEY = 'erapor.session.admin.backup';

function readStoredToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function readBackupToken() {
  return sessionStorage.getItem(ADMIN_BACKUP_KEY);
}

function storeToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

function storeAdminBackup(token) {
  sessionStorage.setItem(ADMIN_BACKUP_KEY, token);
}

function clearStoredSessions() {
  sessionStorage.removeItem(TOKEN_KEY);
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
              storeToken(backupToken);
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

  const login = useCallback(async (username, password) => {
    const result = await api.login({ username, password });
    clearStoredSessions();
    storeToken(result.token);
    setUser(result.user);
    setToken(result.token);
    return result.user;
  }, []);

  const switchAccess = useCallback(async (targetUserId, verificationCode) => {
    if (!user?.roles?.includes('ADMIN') || user?.isSwitchedAccess) {
      throw new Error('Hanya sesi Admin asli yang dapat memulai Tukar Akses.');
    }
    const result = await api.startAdminSwitchAccess(targetUserId, verificationCode, token);
    storeAdminBackup(token);
    storeToken(result.token);
    setUser(result.user);
    setToken(result.token);
    return result.user;
  }, [token, user]);

  const returnToAdmin = useCallback(async () => {
    // Tahan route pada layar pemuatan sampai sesi Admin terverifikasi.
    setLoading(true);
    try {
      try {
        const result = await api.endAdminSwitchAccess(token);
        if (!result?.token) throw new Error('Server tidak mengembalikan sesi Admin yang baru.');

        // Endpoint auth.switchAccess.end membuat token Admin dan mengembalikan
        // identitas Admin dalam respons yang sama. Validasi respons ini agar tidak
        // perlu satu permintaan auth.me tambahan hanya untuk memverifikasi token
        // yang baru saja diterbitkan oleh server.
        const restoredAdmin = result.user;
        if (!restoredAdmin?.roles?.includes('ADMIN') || restoredAdmin.isSwitchedAccess) {
          throw new Error('Sesi yang dikembalikan bukan sesi Admin yang valid.');
        }

        storeToken(result.token);
        sessionStorage.removeItem(ADMIN_BACKUP_KEY);
        setUser(restoredAdmin);
        setToken(result.token);
        return restoredAdmin;
      } catch (switchError) {
        // Jika endpoint pengembalian gagal atau token barunya tidak valid,
        // verifikasi kembali token Admin asli yang disimpan sebelum Tukar Akses.
        const backupToken = readBackupToken();
        if (!backupToken) throw switchError;

        const backupResult = await api.me(backupToken);
        if (!backupResult?.user?.roles?.includes('ADMIN') || backupResult.user.isSwitchedAccess) {
          throw new Error('Sesi Admin cadangan tidak valid. Silakan login ulang sebagai Admin.');
        }

        storeToken(backupToken);
        sessionStorage.removeItem(ADMIN_BACKUP_KEY);
        setUser(backupResult.user);
        setToken(backupToken);
        return backupResult.user;
      }
    } finally {
      setLoading(false);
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
