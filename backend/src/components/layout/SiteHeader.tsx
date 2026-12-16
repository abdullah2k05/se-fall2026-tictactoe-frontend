import { getCurrentUser } from "@/lib/auth/session";
import { toPublicUser } from "@/lib/users/public";
import { HeaderBar, StaticHeaderBar, type HeaderUser } from "./HeaderBar";

/** Static header shown while the session-aware part streams in. */
export function SiteHeaderFallback() {
  return <StaticHeaderBar />;
}

/** Server component: reads the session, then hands the signed-in player to the client bar. */
export async function SiteHeader() {
  const user = await getCurrentUser();
  if (!user) return <HeaderBar user={null} />;

  const viewer = toPublicUser(user);
  const headerUser: HeaderUser = {
    name: viewer.displayName,
    level: viewer.level,
    role: viewer.role,
    isGuest: viewer.isGuest,
  };
  return <HeaderBar user={headerUser} />;
}
