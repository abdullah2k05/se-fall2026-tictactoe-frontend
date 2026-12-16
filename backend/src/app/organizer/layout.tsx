import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/session";

/** Organizers (and the super admin) only. Organizers see their own tournaments and nothing else. */
async function OrganizerGuard({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "organizer" && user.role !== "admin")) redirect("/");
  return <div className="space-y-6">{children}</div>;
}

export default function OrganizerLayout({ children }: LayoutProps<"/organizer">) {
  return (
    <Suspense fallback={null}>
      <OrganizerGuard>{children}</OrganizerGuard>
    </Suspense>
  );
}
