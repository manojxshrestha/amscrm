"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { inputClass, selectClass } from "@/components/ui/form-controls";
import type { RoleListItem } from "@/lib/roles/service";

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  isActive: boolean;
  createdAt: string;
  roles: { id: string; name: string }[];
  roleNames: string[];
};

type Paged = {
  items: UserRow[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

type Props = {
  canManageRoles: boolean;
  currentUserId: string;
};

export function UsersPanel({ canManageRoles, currentUserId }: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged | null>(null);
  const [roles, setRoles] = useState<RoleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState<UserRow | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [resetFor, setResetFor] = useState<UserRow | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "20");
      if (search) params.set("search", search);
      if (status) params.set("status", status);
      const res = await fetch(`/api/users?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to load users");
        return;
      }
      setData(json.data);
    } catch {
      setError("Network error — try again.");
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch("/api/roles");
          const json = await res.json();
          if (!cancelled && res.ok) setRoles(json.data);
        } catch {
          /* roles optional for display */
        }
      })();
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const form = new FormData(e.currentTarget);
      const roleIds = form.getAll("roleIds").map(String);
      const payload = {
        email: String(form.get("email") ?? ""),
        name: String(form.get("name") ?? "") || undefined,
        password: String(form.get("password") ?? ""),
        roleIds,
      };
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json?.error?.message ?? "Could not create user");
        return;
      }
      setShowCreate(false);
      await load();
    } catch {
      setCreateError("Network error — try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    if (!editing) return;
    e.preventDefault();
    setEditError(null);
    setSaving(true);
    try {
      const form = new FormData(e.currentTarget);
      const roleIds = form.getAll("roleIds").map(String);
      const isActive = form.get("isActive") === "on";
      const payload = {
        name: String(form.get("name") ?? "") || null,
        roleIds,
        isActive,
      };
      const res = await fetch(`/api/users/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json?.error?.message ?? "Could not update user");
        return;
      }
      setEditing(null);
      await load();
    } catch {
      setEditError("Network error — try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    if (!resetFor) return;
    e.preventDefault();
    setResetError(null);
    setResetting(true);
    try {
      const form = new FormData(e.currentTarget);
      const res = await fetch(`/api/users/${resetFor.id}/password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: String(form.get("password") ?? "") }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(json?.error?.message ?? "Could not reset password");
        return;
      }
      setResetFor(null);
    } catch {
      setResetError("Network error — try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle>Users</CardTitle>
            <CardDescription>Accounts, roles, and activation status</CardDescription>
          </div>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Cancel" : "Add user"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showCreate ? (
            <form onSubmit={handleCreate} className="space-y-3 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
              {createError ? (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                  {createError}
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Email <span className="text-red-500">*</span>
                  <input name="email" type="email" required className={inputClass} placeholder="name@amsbox.local" />
                </label>
                <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Display name
                  <input name="name" className={inputClass} maxLength={120} placeholder="Optional" />
                </label>
                <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Temporary password <span className="text-red-500">*</span>
                  <input name="password" type="password" required minLength={10} className={inputClass} autoComplete="new-password" />
                </label>
              </div>
              <fieldset className="space-y-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
                <legend className="px-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Roles</legend>
                {roles.map((role) => (
                  <label key={role.id} className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <input type="checkbox" name="roleIds" value={role.id} className="h-4 w-4 rounded border-zinc-300" />
                    <span className="font-mono text-xs">{role.name}</span>
                    {role.isSystem ? <Badge variant="outline">system</Badge> : null}
                  </label>
                ))}
              </fieldset>
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? "Creating…" : "Create user"}
              </Button>
            </form>
          ) : null}

          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              void load();
            }}
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email or name…"
              className={`h-9 w-56 ${inputClass}`}
            />
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className={`h-9 w-36 ${selectClass}`}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <Button type="submit" variant="outline" size="sm">
              Filter
            </Button>
          </form>

          {error ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {error}
            </p>
          ) : null}

          {loading && !data ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
              ))}
            </div>
          ) : null}

          {data && data.items.length === 0 && !loading ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No users match this filter.
            </p>
          ) : null}

          {data && data.items.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Email</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Roles</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {data.items.map((user) => (
                    <tr key={user.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                      <td className="px-3 py-2 font-medium text-zinc-900 dark:text-zinc-100">
                        {user.email}
                        {user.id === currentUserId ? (
                          <span className="ml-2 text-xs text-zinc-400">(you)</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">{user.name ?? "—"}</td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1">
                          {user.roleNames.length === 0 ? (
                            <span className="text-xs text-zinc-400">—</span>
                          ) : (
                            user.roleNames.map((r) => (
                              <Badge key={r} variant="secondary" className="font-mono text-[10px]">
                                {r}
                              </Badge>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={user.isActive ? "success" : "destructive"}>
                          {user.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setEditing(user)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setResetFor(user)}>
                            Reset password
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          {data && data.pageCount > 1 ? (
            <div className="flex items-center justify-between text-sm text-zinc-500 dark:text-zinc-400">
              <span>
                {data.total} user{data.total === 1 ? "" : "s"} · page {data.page} of {data.pageCount}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.page >= data.pageCount}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit user</CardTitle>
            <CardDescription>{editing.email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="space-y-3">
              {editError ? (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                  {editError}
                </p>
              ) : null}
              <label className="block space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Display name
                <input name="name" defaultValue={editing.name ?? ""} className={inputClass} maxLength={120} />
              </label>
              <fieldset className="space-y-2 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
                <legend className="px-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">Roles</legend>
                {roles.map((role) => (
                  <label key={role.id} className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      name="roleIds"
                      value={role.id}
                      defaultChecked={editing.roles.some((r) => r.id === role.id)}
                      className="h-4 w-4 rounded border-zinc-300"
                      disabled={!canManageRoles}
                    />
                    <span className="font-mono text-xs">{role.name}</span>
                  </label>
                ))}
              </fieldset>
              <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={editing.isActive}
                  className="h-4 w-4 rounded border-zinc-300"
                  disabled={editing.id === currentUserId}
                />
                Active (can sign in)
                {editing.id === currentUserId ? (
                  <span className="text-xs text-zinc-400">— cannot deactivate yourself</span>
                ) : null}
              </label>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {resetFor ? (
        <Card>
          <CardHeader>
            <CardTitle>Reset password</CardTitle>
            <CardDescription>{resetFor.email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReset} className="space-y-3">
              {resetError ? (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                  {resetError}
                </p>
              ) : null}
              <label className="block space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                New password <span className="text-red-500">*</span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={10}
                  className={inputClass}
                  autoComplete="new-password"
                />
              </label>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={resetting}>
                  {resetting ? "Resetting…" : "Reset password"}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setResetFor(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
