import { guard } from '@/lib/auth';
import { q } from '@/lib/db';
import { getDevices, presenceKey, type Presence } from '@/lib/devices';
import { isDisplayOn } from '@/lib/settings';
import { getSettings, toImage } from '@/lib/store';

const ONLINE_WINDOW_MS = 35_000;

/** All connected TVs with what each is showing, plus the playlists to choose from. */
export async function GET() {
  const no = await guard();
  if (no) return no;
  const [devices, settings, playlists, presenceRows] = await Promise.all([
    getDevices(),
    getSettings(),
    q('SELECT id, name FROM playlists ORDER BY created_at'),
    q("SELECT key, value FROM kv WHERE key LIKE 'presence:%'"),
  ]);
  const presence = new Map<string, Presence>(presenceRows.map((r) => [r.key, r.value]));
  const currentIds = [...new Set([...presence.values()].map((p) => p.currentImageId).filter(Boolean))];
  const images = currentIds.length ? await q('SELECT * FROM images WHERE id = ANY($1::text[])', [currentIds]) : [];
  const now = Date.now();
  return Response.json({
    scheduledOff: !isDisplayOn(new Date(), settings),
    playlists,
    devices: devices.map((d) => {
      const p = presence.get(presenceKey(d.id)) || { currentImageId: null, lastSeen: 0 };
      const cur = images.find((i) => i.id === p.currentImageId);
      return {
        id: d.id,
        name: d.name,
        token: d.token,
        playlistId: d.playlistId,
        paused: d.paused,
        online: now - p.lastSeen < ONLINE_WINDOW_MS,
        lastSeen: p.lastSeen,
        current: cur ? toImage(cur) : null,
      };
    }),
  });
}
