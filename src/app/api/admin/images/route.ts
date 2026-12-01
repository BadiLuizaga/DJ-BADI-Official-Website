import { rejectAdminRequest } from "@/lib/admin/guard";
import { currentPreview, SLOTS, type SlotName } from "@/lib/admin/site-images";

export async function GET(request: Request) {
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;
  const slots = await Promise.all(
    (Object.keys(SLOTS) as SlotName[]).map(async (slot) => ({
      slot,
      label: SLOTS[slot].label,
      hint: SLOTS[slot].hint,
      preview: await currentPreview(slot),
    }))
  );
  return Response.json({ slots });
}
