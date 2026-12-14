import { DEFAULT_DAYS, PERIODS } from "@/lib/social/instagram";

import SocialPage from "../_components/SocialPage";

export default async function AdminInstagramPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const requested = Number((await searchParams).dias);
  const days = PERIODS.includes(requested) ? requested : DEFAULT_DAYS;
  return <SocialPage id="instagram" days={days} periods={PERIODS} />;
}
