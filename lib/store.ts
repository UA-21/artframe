import { randomBytes } from 'node:crypto';
import { q, type Row } from './db';
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './settings';

export type Image = {
  id: string;
  source: string;
  title: string;
  artist: string;
  date: string;
  credit: string;
  url: string;
  thumbUrl: string;
  width: number | null;
  height: number | null;
  fit: 'contain' | 'cover' | null;
  createdAt: string;
};

export const toImage = (r: Row): Image => ({
  id: r.id,
  source: r.source,
  title: r.title,
  artist: r.artist,
  date: r.date_text,
  credit: r.credit,
  url: r.url,
  thumbUrl: r.thumb_url,
  width: r.width,
  height: r.height,
  fit: r.fit,
  createdAt: r.created_at,
});

export async function getKv<T>(key: string, fallback: T): Promise<T> {
  const rows = await q('SELECT value FROM kv WHERE key = $1', [key]);
  return rows.length ? (rows[0].value as T) : fallback;
}

export async function setKv(key: string, value: unknown): Promise<void> {
  await q(
    'INSERT INTO kv (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    [key, JSON.stringify(value)],
  );
}

export async function getSettings(): Promise<Settings> {
  const s = { ...DEFAULT_SETTINGS, ...(await getKv<Partial<Settings>>('settings', {})) };
  if (!s.deviceToken) {
    s.deviceToken = randomBytes(24).toString('base64url');
    await setKv('settings', s);
  }
  return s;
}

export async function updateSettings(patch: Record<string, unknown>): Promise<Settings> {
  const next = { ...(await getSettings()), ...sanitizeSettings(patch) };
  await setKv('settings', next);
  await bumpVersion();
  return next;
}

/** Bumped whenever images, playlists, settings or TV assignments change. */
export type State = { version: number };

export async function getState(): Promise<State> {
  return { version: (await getKv<Partial<State>>('state', {})).version || 1 };
}

/** Tell every TV that something changed and it should reload its playlist. */
export async function bumpVersion(): Promise<void> {
  const state = await getKv<Record<string, unknown>>('state', {});
  await setKv('state', { ...state, version: (Number(state.version) || 1) + 1 });
}

/** Images of a playlist in order, or the whole library when playlistId is null. */
export async function activeImages(playlistId: string | null): Promise<Image[]> {
  if (playlistId) {
    const rows = await q(
      `SELECT i.* FROM playlist_items p JOIN images i ON i.id = p.image_id
       WHERE p.playlist_id = $1 ORDER BY p.position`,
      [playlistId],
    );
    return rows.map(toImage);
  }
  return (await q('SELECT * FROM images ORDER BY created_at DESC')).map(toImage);
}

export async function storageUsedBytes(): Promise<number> {
  return Number((await q('SELECT COALESCE(SUM(bytes), 0) AS total FROM images'))[0].total);
}

export const storageCapBytes = () => (Number(process.env.MAX_STORAGE_MB) || 900) * 1024 * 1024;
