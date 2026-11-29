import { presenceKey } from '@/lib/devices';
import { frameAuth } from '@/lib/frame-auth';
import { isDisplayOn } from '@/lib/settings';
import { getSettings, getState, setKv } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** Polled by each TV every few seconds. Small on purpose. */
export async function GET(req: Request) {
  const device = await frameAuth(req);
  if (device instanceof Response) return device;
  const current = new URL(req.url).searchParams.get('current') || null;
  const [state, settings] = await Promise.all([
    getState(),
    getSettings(),
    setKv(presenceKey(device.id), { currentImageId: current, lastSeen: Date.now() }),
  ]);
  return Response.json(
    {
      version: state.version,
      paused: device.paused,
      cmdSeq: device.cmdSeq,
      cmdType: device.cmdType,
      off: !isDisplayOn(new Date(), settings),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
