import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { setMemberActive, setMemberRole } from "@/lib/actions/admin";
import { PageHeader, Panel, PanelHeader } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/client/action-button";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { CreateMemberForm, ResetPasswordForm } from "@/components/admin/admin-forms";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage() {
  const admin = await requireAdmin();
  const users = await db.user.findMany({
    orderBy: [{ active: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, active: true },
  });
  const activeCount = users.filter((u) => u.active).length;

  return (
    <>
      <PageHeader title="Admin" description={`${activeCount} active members.`} />
      <AdminTabs active="members" />
      <div className="space-y-5">
        <Panel>
          <PanelHeader title="Add member" description="Members sign in with email and password." />
          <CreateMemberForm />
        </Panel>

        <Panel>
          <PanelHeader title="Team" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead className="border-b border-border bg-surface-2 text-left text-[12px] text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Role</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id} className={u.active ? "" : "text-faint"}>
                    <td className="px-4 py-2">
                      <p className="font-medium">
                        {u.name}
                        {u.id === admin.id && <span className="font-normal text-faint"> (you)</span>}
                      </p>
                      <p className="text-[11px] text-faint">{u.email}</p>
                    </td>
                    <td className="px-4 py-2">{u.role === "ADMIN" ? <Badge tone="solid">Admin</Badge> : <Badge>Member</Badge>}</td>
                    <td className="px-4 py-2">{u.active ? <Badge tone="green" dot>Active</Badge> : <Badge dot>Deactivated</Badge>}</td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {u.active && <ResetPasswordForm userId={u.id} name={u.name} />}
                        {u.id !== admin.id && u.active && (
                          <ActionButton
                            action={setMemberRole.bind(null, u.id, u.role === "ADMIN" ? "MEMBER" : "ADMIN")}
                            size="sm"
                            variant="ghost"
                          >
                            {u.role === "ADMIN" ? "Make member" : "Make admin"}
                          </ActionButton>
                        )}
                        {u.id !== admin.id && (
                          <ActionButton
                            action={setMemberActive.bind(null, u.id, !u.active)}
                            size="sm"
                            variant={u.active ? "danger" : "secondary"}
                            confirm={u.active ? `Deactivate ${u.name}? They can't sign in and their upcoming RSVPs are released.` : undefined}
                          >
                            {u.active ? "Deactivate" : "Reactivate"}
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}
