import { guard } from '@/lib/auth';
import { updateDevice } from '@/lib/devices';

/** { deviceId, action: 'next' | 'prev' | 'pause' | 'play' } — picked up by that TV on its next poll. */
export async function POST(req: Request) {
  const no = await guard();
  if (no) return no;
  const { action, deviceId } = await req.json().catch(() => ({}));
  if (!['next', 'prev', 'pause', 'play'].includes(action)) {
    return Response.json({ error: 'Unknown action.' }, { status: 400 });
  }
  const device = await updateDevice(String(deviceId), (d) => {
    if (action === 'pause') d.paused = true;
    else if (action === 'play') d.paused = false;
    else {
      d.cmdSeq++;
      d.cmdType = action;
    }
  });
  if (!device) return Response.json({ error: 'TV not found.' }, { status: 404 });
  return Response.json({ paused: device.paused });
}
