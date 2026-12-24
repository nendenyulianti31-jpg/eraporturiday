import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/**
 * Shared collection backed by the DataSIAKAD Google Sheets tab.
 * The setter remains compatible with React setState(updater) call sites.
 */
export function useSheetCollection(moduleKey, token, enabled = true) {
  const [items, setItemsState] = useState([]);
  const [status, setStatus] = useState(enabled ? 'loading' : 'idle');
  const [error, setError] = useState('');
  const recordsRef = useRef([]);
  const readyRef = useRef(false);
  const queuesRef = useRef(new Map());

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

  const queueRequest = useCallback((id, request) => {
    const queues = queuesRef.current;
    const previous = queues.get(id) || Promise.resolve();
    const next = previous.catch(() => undefined).then(request).catch((requestError) => {
      setError(requestError?.message || 'Perubahan gagal disimpan ke Google Sheets.');
      throw requestError;
    });
    queues.set(id, next);
    next.finally(() => {
      if (queues.get(id) === next) queues.delete(id);
    }).catch(() => undefined);
  }, []);

  const setItems = useCallback((nextOrUpdater) => {
    if (!readyRef.current) {
      setError('Data belum selesai dimuat dari Google Sheets. Perubahan belum disimpan.');
      return;
    }
    const previous = recordsRef.current;
    const proposed = typeof nextOrUpdater === 'function' ? nextOrUpdater(previous) : nextOrUpdater;
    if (!Array.isArray(proposed)) return;
    const next = proposed.map((record) => {
      if (record && record.id) return record;
      const id = globalThis.crypto?.randomUUID?.() || ('REC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9));
      return { ...record, id };
    });
    const previousById = new Map(previous.map((record) => [String(record.id), record]));
    const nextById = new Map(next.map((record) => [String(record.id), record]));

    next.forEach((record) => {
      const id = String(record.id);
      const before = previousById.get(id);
      if (!before || JSON.stringify(before) !== JSON.stringify(record)) {
        queueRequest(id, () => api.siakadRecordsSave(moduleKey, record, token));
      }
    });
    previous.forEach((record) => {
      const id = String(record.id);
      if (!nextById.has(id)) queueRequest(id, () => api.siakadRecordsDelete(moduleKey, id, token));
    });

    recordsRef.current = next;
    setItemsState(next);
  }, [moduleKey, token, queueRequest]);

  const refresh = useCallback(async () => {
    if (!enabled || !token) return;
    setStatus('loading');
    setError('');
    try {
      const result = await api.siakadRecordsList(moduleKey, token);
      const rows = Array.isArray(result?.records) ? result.records : [];
      recordsRef.current = rows;
      setItemsState(rows);
      readyRef.current = true;
      setStatus('ready');
    } catch (requestError) {
      setError(requestError?.message || 'Data gagal dimuat dari Google Sheets.');
      setStatus('error');
    }
  }, [enabled, moduleKey, token]);

  return { items, setItems, status, error, refresh };
}
