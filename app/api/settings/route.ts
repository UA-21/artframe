import { guard } from '@/lib/auth';
import { getSettings, storageCapBytes, storageUsedBytes, updateSettings } from '@/lib/store';

export async function GET() {
  const no = await guard();
  if (no) return no;
  return Response.json({
    settings: await getSettings(),
    storage: { usedBytes: await storageUsedBytes(), capBytes: storageCapBytes() },
  });
}

export async function PATCH(req: Request) {
  const no = await guard();
  if (no) return no;
  const patch = await req.json().catch(() => ({}));
  return Response.json({ settings: await updateSettings(patch) });
}
