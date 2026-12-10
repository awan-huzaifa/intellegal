import { Sidebar } from "@/components/sidebar";
import { createClient } from "@/lib/supabase/server";

/** Shell for every tool: brand sidebar on the left, tool content on the right. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="min-h-screen bg-paper">
      <Sidebar email={user?.email ?? null} />
      <div className="lg:pl-64">{children}</div>
    </div>
  );
}
