"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { inputClass, textareaClass } from "@/components/ui/form-controls";
import { PERMISSION_CODES } from "@/lib/rbac/permissions";
import type { RoleListItem } from "@/lib/roles/service";

function groupPermissions(codes: readonly string[]): Record<string, string[]> {
  const groups: Record<string, string[]> = {};
  for (const code of codes) {
    const [group] = code.split(".");
    if (!groups[group]) groups[group] = [];
    groups[group].push(code);
  }
  return groups;
}

export function RolesPanel() {
  const [roles, setRoles] = useState<RoleListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<RoleListItem | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const groups = useMemo(() => groupPermissions(PERMISSION_CODES), []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/roles");
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Failed to load roles");
        return;
      }
      setRoles(json.data);
    } catch {
      setError("Network error — try again.");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const form = new FormData(e.currentTarget);
      const permissionCodes = form.getAll("permissionCodes").map(String);
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") ?? ""),
          description: String(form.get("description") ?? "") || undefined,
          permissionCodes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json?.error?.message ?? "Could not create role");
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
      const permissionCodes = form.getAll("permissionCodes").map(String);
      const metaRes = await fetch(`/api/roles/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: String(form.get("description") ?? "") || null,
        }),
      });
      const metaJson = await metaRes.json();
      if (!metaRes.ok) {
        setEditError(metaJson?.error?.message ?? "Could not update role");
        return;
      }
      const permRes = await fetch(`/api/roles/${editing.id}/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissionCodes }),
      });
      const permJson = await permRes.json();
      if (!permRes.ok) {
        setEditError(permJson?.error?.message ?? "Could not update permissions");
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

  async function handleDelete(role: RoleListItem) {
    if (!window.confirm(`Delete role "${role.name}"? This cannot be undone.`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/roles/${role.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json?.error?.message ?? "Could not delete role");
        return;
      }
      await load();
    } catch {
      setActionError("Network error — try again.");
    }
  }

  return (
    <div className="space-y-4">
      {actionError ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {actionError}
        </p>
      ) : null}

      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle>Roles</CardTitle>
            <CardDescription>Permission bundles assigned to users</CardDescription>
          </div>
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Cancel" : "Add role"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
              {error}
            </p>
          ) : null}

          {!roles && !error ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
              ))}
            </div>
          ) : null}

          {roles && roles.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">No roles yet.</p>
          ) : null}

          {roles && roles.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Description</th>
                    <th className="px-3 py-2 font-medium">Permissions</th>
                    <th className="px-3 py-2 font-medium">Users</th>
                    <th className="px-3 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {roles.map((role) => (
                    <tr key={role.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                      <td className="px-3 py-2">
                        <span className="font-mono text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {role.name}
                        </span>
                        {role.isSystem ? (
                          <Badge variant="outline" className="ml-2">
                            system
                          </Badge>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {role.description ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">
                        {role.permissionCodes.length}
                      </td>
                      <td className="px-3 py-2 text-zinc-600 dark:text-zinc-300">{role.userCount}</td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setEditing(role)}>
                            Edit
                          </Button>
                          {!role.isSystem && role.userCount === 0 ? (
                            <Button size="sm" variant="destructive" onClick={() => void handleDelete(role)}>
                              Delete
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>New role</CardTitle>
            <CardDescription>Lowercase name with underscores, e.g. sales_coordinator</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
              {createError ? (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                  {createError}
                </p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Name <span className="text-red-500">*</span>
                  <input name="name" required pattern="[a-z][a-z0-9_]*" className={inputClass} placeholder="sales_coordinator" />
                </label>
                <label className="space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Description
                  <input name="description" className={inputClass} maxLength={500} />
                </label>
              </div>
              <PermissionCheckboxes groups={groups} selected={[]} />
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? "Creating…" : "Create role"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {editing ? (
        <Card>
          <CardHeader>
            <CardTitle>Edit role</CardTitle>
            <CardDescription className="font-mono">{editing.name}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdate} className="space-y-3">
              {editError ? (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                  {editError}
                </p>
              ) : null}
              <label className="block space-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Description
                <textarea
                  name="description"
                  defaultValue={editing.description ?? ""}
                  rows={2}
                  maxLength={500}
                  className={textareaClass}
                />
              </label>
              <PermissionCheckboxes groups={groups} selected={editing.permissionCodes} />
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
    </div>
  );
}

function PermissionCheckboxes({
  groups,
  selected,
}: {
  groups: Record<string, string[]>;
  selected: string[];
}) {
  const selectedSet = new Set(selected);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(groups).map(([group, codes]) => (
        <fieldset key={group} className="space-y-1.5 rounded-md border border-zinc-200 p-3 dark:border-zinc-700">
          <legend className="px-1 text-sm font-medium capitalize text-zinc-700 dark:text-zinc-300">
            {group}
          </legend>
          {codes.map((code) => (
            <label
              key={code}
              className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300"
            >
              <input
                type="checkbox"
                name="permissionCodes"
                value={code}
                defaultChecked={selectedSet.has(code)}
                className="h-3.5 w-3.5 rounded border-zinc-300"
              />
              <span className="font-mono">{code}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}
