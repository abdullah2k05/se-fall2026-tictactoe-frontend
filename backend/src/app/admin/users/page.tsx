import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { UserAdminPanel } from "./UserAdminPanel";

export const metadata: Metadata = { title: "Users · Admin" };

export default function AdminUsersPage() {
  return (
    <>
      <PageHeader
        title="Users"
        description="Search accounts; suspend, ban, rename or turn off chat; choose organizers."
      />
      <Suspense fallback={<p className="text-muted">Loading users…</p>}>
        <UserAdminPanel />
      </Suspense>
    </>
  );
}
