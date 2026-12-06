import { createClient } from "@/lib/supabase/server";
import { AnnouncementClientManager } from "./announcement-client";

export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  const supabase = await createClient();

  const { data: announcements } = await supabase
    .from("broadcast_announcements")
    .select("*")
    .order("created_at", { ascending: false });

  const items = announcements || [];
  const stateKey = items.map((a) => `${a.id}:${a.is_active}`).join("|");

  return <AnnouncementClientManager key={stateKey} initialAnnouncements={items} />;
}
