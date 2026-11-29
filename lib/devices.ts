import { randomBytes, randomUUID } from 'node:crypto';
import { safeEqual } from './auth';
import { q } from './db';
import { bumpVersion, getKv, getSettings, setKv } from './store';

/** One connected TV ("frame"): its own playlist and its own play/pause/next state. */
export type Device = {
  id: string;
  name: string;
  token: string;
  playlistId: string | null; // null = whole library
  paused: boolean;
  cmdSeq: number;
  cmdType: 'next' | 'prev' | null;
  createdAt: string;
};

/** What a TV last reported; kept apart from Device so TV polls never overwrite commands. */
export type Presence = { currentImageId: string | null; lastSeen: number };
export const presenceKey = (deviceId: string) => `presence:${deviceId}`;

export async function getDevices(): Promise<Device[]> {
  const list = await getKv<Device[] | null>('devices', null);
  if (list) return list;
  // First run after upgrading from the single-TV version: TVs already connected with the
  // shared link keep working as one frame, with the playlist that was active.
  const settings = await getSettings();
  const old = await getKv<{ paused?: boolean; cmdSeq?: number }>('state', {});
  const first: Device = {
    id: randomUUID(),
    name: 'TV 1',
    token: settings.deviceToken,
    playlistId: settings.activePlaylistId,
    paused: !!old.paused,
    cmdSeq: old.cmdSeq || 0,
    cmdType: null,
    createdAt: new Date().toISOString(),
  };
  await setKv('devices', [first]);
  return [first];
}

export async function findDeviceByToken(token: string): Promise<Device | null> {
  if (!token) return null;
  return (await getDevices()).find((d) => safeEqual(d.token, token)) || null;
}

export async function addDevice(): Promise<Device> {
  const list = await getDevices();
  let n = list.length + 1;
  while (list.some((d) => d.name === `TV ${n}`)) n++;
  const device: Device = {
    id: randomUUID(),
    name: `TV ${n}`,
    token: randomBytes(24).toString('base64url'),
    playlistId: null,
    paused: false,
    cmdSeq: 0,
    cmdType: null,
    createdAt: new Date().toISOString(),
  };
  await setKv('devices', [...list, device]);
  return device;
}

/** Apply a change to one device. Returns null when it does not exist. */
export async function updateDevice(id: string, fn: (d: Device) => void): Promise<Device | null> {
  const list = await getDevices();
  const device = list.find((d) => d.id === id);
  if (!device) return null;
  fn(device);
  await setKv('devices', list);
  return device;
}

/** Disconnect a TV: its token stops working and it falls back to the pairing screen. */
export async function removeDevice(id: string): Promise<void> {
  await setKv('devices', (await getDevices()).filter((d) => d.id !== id));
  await q('DELETE FROM kv WHERE key = $1', [presenceKey(id)]);
}

/** A deleted playlist must not stay assigned to a TV. */
export async function unassignPlaylist(playlistId: string): Promise<void> {
  const list = await getDevices();
  let changed = false;
  for (const d of list) {
    if (d.playlistId === playlistId) {
      d.playlistId = null;
      changed = true;
    }
  }
  if (changed) await setKv('devices', list);
  await bumpVersion();
}
