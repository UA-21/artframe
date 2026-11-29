import { findDeviceByToken, type Device } from './devices';

/** Identifies the calling TV by its device token. Returns the device, or a 401 response. */
export async function frameAuth(req: Request): Promise<Device | Response> {
  const device = await findDeviceByToken(new URL(req.url).searchParams.get('device') || '');
  return device || Response.json({ error: 'unknown device' }, { status: 401 });
}
