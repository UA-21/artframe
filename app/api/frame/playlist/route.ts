import { frameAuth } from '@/lib/frame-auth';
import { BLOB_ROUTE } from '@/lib/storage';
import { activeImages, getSettings, getState } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** Everything a TV needs to run its slideshow on its own. */
export async function GET(req: Request) {
  const device = await frameAuth(req);
  if (device instanceof Response) return device;
  const [state, settings, images] = await Promise.all([getState(), getSettings(), activeImages(device.playlistId)]);
  const { deviceToken: _t, activePlaylistId: _p, ...display } = settings;
  // Uploaded images are private: the TV proves who it is with its device token.
  const sign = (url: string) => (url.startsWith(BLOB_ROUTE) ? `${url}?device=${encodeURIComponent(device.token)}` : url);
  return Response.json(
    {
      version: state.version,
      name: device.name,
      settings: display,
      items: images.map((i) => ({
        id: i.id,
        url: sign(i.url),
        title: i.title,
        artist: i.artist,
        date: i.date,
        fit: i.fit,
      })),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
