"use client";
import { useCallback, useEffect, useState } from "react";
import { useAuth, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { TableWrap, Td, Th } from "@/components/ui/table";
import { EmptyState, TableSkeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { ROLES, fmtDay, label, type Role, type User } from "@/lib/types";

export default function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [users, setUsers] = useState<User[] | null>(null);

  const load = useCallback(() => {
    setUsers(null);
    api.users(role || undefined, search || undefined).then((r) => setUsers(r.items))
      .catch((e) => { toast(errorMessage(e), "error"); setUsers([]); });
  }, [role, search, toast]);
  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);

  if (me && me.role !== "ADMIN") {
    return <EmptyState title="Admins only" hint="User management is restricted to administrators." />;
  }
  async function update(id: string, patch: { role?: Role; isActive?: boolean }, success: string) {
    try { await api.updateUser(id, patch); toast(success); load(); }
    catch (e) { toast(errorMessage(e), "error"); }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Users</h1>
      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-2">
          <Input placeholder="Search name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role filter">
            <option value="">All roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}
          </Select>
        </div>
        {!users ? <TableSkeleton />
          : users.length === 0 ? <EmptyState title="No users match" />
          : (
            <TableWrap>
              <thead><tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Status</Th><Th>Joined</Th><Th /></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <Td className="font-medium">{u.name}{u.id === me?.id && <span className="text-slate-400"> (you)</span>}</Td>
                    <Td>{u.email}</Td>
                    <Td>
                      <Select value={u.role} disabled={u.id === me?.id} aria-label={`Role for ${u.name}`}
                        onChange={(e) => update(u.id, { role: e.target.value as Role }, `${u.name} is now ${label(e.target.value)}`)}
                        className="w-36">
                        {ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                      </Select>
                    </Td>
                    <Td><Badge tone={u.isActive ? "green" : "red"}>{u.isActive ? "Active" : "Deactivated"}</Badge></Td>
                    <Td>{fmtDay(u.createdAt)}</Td>
                    <Td>
                      <Button variant="outline" disabled={u.id === me?.id}
                        onClick={() => update(u.id, { isActive: !u.isActive }, u.isActive ? `${u.name} deactivated` : `${u.name} reactivated`)}>
                        {u.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
      </Card>
    </div>
  );
}
