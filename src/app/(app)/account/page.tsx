import type { Metadata } from "next";
import { requireUser } from "@/lib/session";
import { PageHeader, Panel, PanelHeader } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { PasswordForm } from "@/components/admin/password-form";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="max-w-[560px]">
      <PageHeader title="Account" />
      <div className="space-y-5">
        <Panel>
          <PanelHeader title="Profile" description="Ask an admin to change your name or email." />
          <dl className="grid grid-cols-[100px_1fr] gap-y-2 px-4 py-4 text-[13px]">
            <dt className="text-muted">Name</dt>
            <dd>{user.name}</dd>
            <dt className="text-muted">Email</dt>
            <dd>{user.email}</dd>
            <dt className="text-muted">Role</dt>
            <dd>{user.role === "ADMIN" ? <Badge tone="solid">Admin</Badge> : <Badge>Member</Badge>}</dd>
          </dl>
        </Panel>
        <Panel>
          <PanelHeader title="Password" />
          <PasswordForm />
        </Panel>
      </div>
    </div>
  );
}
