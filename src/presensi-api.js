// API client React -> Google Apps Script Web App.
// Pakai Content-Type: text/plain agar browser tidak memicu CORS preflight OPTIONS.

export const GAS_URL = import.meta.env.VITE_GAS_URL || '';
let memorySessionToken = '';

export function setPresensiToken(token) {
  memorySessionToken = String(token || '');
  try {
    if (memorySessionToken) localStorage.setItem('tutwuri_token', memorySessionToken);
    else localStorage.removeItem('tutwuri_token');
  } catch { /* Sesi tetap aktif selama tab ini terbuka jika browser membatasi storage. */ }
}

export function getPresensiToken() {
  try {
    const stored = localStorage.getItem('tutwuri_token') || '';
    if (stored) memorySessionToken = stored;
    return stored || memorySessionToken;
  } catch {
    return memorySessionToken;
  }
}

export function clearPresensiToken() {
  memorySessionToken = '';
  try { localStorage.removeItem('tutwuri_token'); } catch { /* Tidak ada tindakan tambahan. */ }
}

export async function callGas(action, payload = {}, retries = 0) {
  if (!GAS_URL || !/^https:\/\/script\.google\.com\/macros\/s\//.test(GAS_URL)) {
    throw new Error('VITE_GAS_URL belum diatur dengan URL Google Apps Script Web App.');
  }
  const token = action === 'auth.sso.exchange' ? '' : getPresensiToken();

  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token, ...payload }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Permintaan gagal.');
      return data;
    } catch (err) {
      lastErr = err;
      if (i < retries) await new Promise((r) => setTimeout(r, 450 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function compressImage(fileOrCanvas, maxW = 720, quality = 0.72) {
  const img = fileOrCanvas instanceof HTMLCanvasElement
    ? fileOrCanvas
    : await createImageBitmap(fileOrCanvas);
  const w = Math.min(maxW, img.width);
  const h = Math.round((img.height / img.width) * w);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/jpeg', quality);
}

export function getGps() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('GPS tidak didukung browser.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => reject(new Error('Izin GPS ditolak atau gagal membaca lokasi.')),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export function fmtLate(mins) {
  if (!mins || mins <= 0) return '';
  if (mins < 60) return `+${mins} mnt`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m ? `+${h}j ${m}m` : `+${h}j`;
}
