import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/**
 * Shared collection backed by the DataSIAKAD Google Sheets tab.
 * Writes are serialized per collection and local state changes only after
 * Google Sheets confirms the complete transaction.
 */
export function useSheetCollection(moduleKey, token, enabled = true) {
  const [items, setItemsState] = useState([]);
  const [status, setStatus] = useState(enabled ? 'loading' : 'idle');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const recordsRef = useRef([]);
  const readyRef = useRef(false);
  const writeQueueRef = useRef(Promise.resolve());
  const pendingWritesRef = useRef(0);

  useEffect(() => {
    let active = true;
    readyRef.current = false;
    recordsRef.current = [];
    setItemsState([]);
    setError('');
    if (!enabled) {
      setStatus('idle');
      return () => { active = false; };
    }
    if (!token) {
      setStatus('error');
      setError('Sesi login tidak tersedia. Silakan login ulang.');
      return () => { active = false; };
    }
    setStatus('loading');
    api.siakadRecordsList(moduleKey, token).then((result) => {
      if (!active) return;
      const rows = Array.isArray(result?.records) ? result.records : [];
      recordsRef.current = rows;
      setItemsState(rows);
      readyRef.current = true;
      setStatus('ready');
    }).catch((requestError) => {
      if (!active) return;
      recordsRef.current = [];
      setItemsState([]);
      setError(requestError?.message || 'Data gagal dimuat dari Google Sheets.');
      setStatus('error');
    });
    return () => { active = false; };
  }, [moduleKey, token, enabled]);

  const setItems = useCallback((nextOrUpdater) => {
    const operation = writeQueueRef.current.catch(() => undefined).then(async () => {
      if (!enabled || !readyRef.current || !token) {
        const message = !token
          ? 'Sesi login tidak tersedia. Silakan login ulang.'
          : 'Data belum selesai dimuat dari Google Sheets. Perubahan belum disimpan.';
        setError(message);
        return { ok: false, error: message };
      }

      const previous = recordsRef.current;
      const proposed = typeof nextOrUpdater === 'function'
        ? nextOrUpdater(previous)
        : nextOrUpdater;
      if (!Array.isArray(proposed)) {
        const message = 'Perubahan data tidak valid.';
        setError(message);
        return { ok: false, error: message };
      }

      const next = proposed.map((record) => {
        if (record && record.id) return record;
        const id = globalThis.crypto?.randomUUID?.() ||
          ('REC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9));
        return { ...record, id };
      });

      const previousById = new Map(previous.map((record) => [String(record.id), record]));
      const nextById = new Map(next.map((record) => [String(record.id), record]));
      const writes = [];

      next.forEach((record) => {
        const id = String(record.id);
        const before = previousById.get(id);
        if (!before || JSON.stringify(before) !== JSON.stringify(record)) {
          writes.push(() => api.siakadRecordsSave(moduleKey, record, token));
        }
      });
      previous.forEach((record) => {
        const id = String(record.id);
        if (!nextById.has(id)) {
          writes.push(() => api.siakadRecordsDelete(moduleKey, id, token));
        }
      });

      if (!writes.length) return { ok: true, unchanged: true };

      // Keep controlled forms responsive while writes are pending. On failure,
      // reconcile against the authoritative server list before allowing the
      // next queued mutation to start.
      recordsRef.current = next;
      setItemsState(next);
      pendingWritesRef.current += 1;
      setSaving(true);
      try {
        let failed = null;
        // Setiap operasi backend memakai ScriptLock global. Jalankan satu per
        // satu agar perubahan paralel tidak saling berebut lock dan berhenti
        // segera setelah satu operasi gagal.
        for (const write of writes) {
          try {
            await write();
          } catch (writeError) {
            failed = writeError;
            break;
          }
        }
        if (failed) {
          let message = failed?.message || 'Perubahan gagal disimpan ke Google Sheets.';
          try {
            const refreshed = await api.siakadRecordsList(moduleKey, token);
            const authoritativeRows = Array.isArray(refreshed?.records) ? refreshed.records : [];
            recordsRef.current = authoritativeRows;
            setItemsState(authoritativeRows);
            readyRef.current = true;
            message += ' Data berhasil dimuat ulang dari server.';
          } catch {
            recordsRef.current = previous;
            setItemsState(previous);
            message += ' Muat ulang halaman untuk memastikan kondisi data terbaru.';
          }
          setError(message);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('erapor:siakad-write-error', {
              detail: { moduleKey, message }
            }));
          }
          return { ok: false, error: message };
        }

        recordsRef.current = next;
        setItemsState(next);
        setError('');
        return { ok: true, items: next };
      } catch (requestError) {
        const message = requestError?.message || 'Perubahan gagal disimpan ke Google Sheets.';
        setError(message);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('erapor:siakad-write-error', {
            detail: { moduleKey, message }
          }));
        }
        return { ok: false, error: message };
      } finally {
        pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
        setSaving(pendingWritesRef.current > 0);
      }
    }).catch((requestError) => {
      const message = requestError?.message || 'Perubahan data gagal diproses.';
      setError(message);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('erapor:siakad-write-error', {
          detail: { moduleKey, message }
        }));
      }
      return { ok: false, error: message };
    });

    writeQueueRef.current = operation;
    return operation;
  }, [enabled, moduleKey, token]);

  const refresh = useCallback(async () => {
    if (!enabled || !token) return { ok: false };
    await writeQueueRef.current.catch(() => undefined);
    setStatus('loading');
    setError('');
    try {
      const result = await api.siakadRecordsList(moduleKey, token);
      const rows = Array.isArray(result?.records) ? result.records : [];
      recordsRef.current = rows;
      setItemsState(rows);
      readyRef.current = true;
      setStatus('ready');
      return { ok: true, items: rows };
    } catch (requestError) {
      const message = requestError?.message || 'Data gagal dimuat dari Google Sheets.';
      setError(message);
      setStatus('error');
      return { ok: false, error: message };
    }
  }, [enabled, moduleKey, token]);

  return { items, setItems, status, error, saving, refresh };
}
