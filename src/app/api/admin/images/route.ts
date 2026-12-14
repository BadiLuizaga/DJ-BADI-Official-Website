import { connection } from "next/server";

import { rejectAdminRequest } from "@/lib/admin/guard";
import { currentPreview, savedVersions, SLOTS, type SlotName } from "@/lib/admin/site-images";

export async function GET(request: Request) {
  await connection(); // sin esto, el build deja la respuesta fija (404)
  const rejected = rejectAdminRequest(request);
  if (rejected) return rejected;
  const slots = await Promise.all(
    (Object.keys(SLOTS) as SlotName[]).map(async (slot) => ({
      slot,
      label: SLOTS[slot].label,
      hint: SLOTS[slot].hint,
      preview: await currentPreview(slot),
      versions: (await savedVersions(slot)).filter((v) => !v.current),
    }))
  );
  return Response.json({ slots });
}
