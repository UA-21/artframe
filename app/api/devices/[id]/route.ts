import { guard } from '@/lib/auth';
import { q } from '@/lib/db';
import { removeDevice, updateDevice } from '@/lib/devices';
import { bumpVersion } from '@/lib/store';

type Ctx = { params: Promise<{ id: string }> };

/** Rename a TV and/or choose its playlist: { name?, playlistId? } (playlistId null = whole library) */
export async function PATCH(req: Request, { params }: Ctx) {
  const no = await guard();
  if (no) return no;
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  if (typeof b.playlistId === 'string' && !(await q('SELECT 1 FROM playlists WHERE id = $1', [b.playlistId])).length) {
    return Response.json({ error: 'Playlist not found.' }, { status: 400 });
  }
  const device = await updateDevice(id, (d) => {
    if (typeof b.name === 'string' && b.name.trim()) d.name = b.name.trim().slice(0, 40);
    if (b.playlistId === null || typeof b.playlistId === 'string') d.playlistId = b.playlistId;
  });
  if (!device) return Response.json({ error: 'TV not found.' }, { status: 404 });
  await bumpVersion();
  return Response.json({ ok: true });
}

/** Disconnect a TV. It goes back to showing a pairing code. */
export async function DELETE(_req: Request, { params }: Ctx) {
  const no = await guard();
  if (no) return no;
  await removeDevice((await params).id);
  return Response.json({ ok: true });
}
