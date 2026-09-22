import { requirePermission } from "@/lib/rbac/session";
import { listSettings, upsertSetting } from "@/lib/settings/service";
import { revalidatePath } from "next/cache";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

async function saveSetting(formData: FormData): Promise<void> {
  "use server";
  const user = await requirePermission("settings.manage");
  const key = String(formData.get("key") ?? "");
  const raw = String(formData.get("value") ?? "");
  const description = String(formData.get("description") ?? "") || null;

  let value: unknown = raw;
  if (raw === "true") value = true;
  else if (raw === "false") value = false;
  else if (raw !== "" && !Number.isNaN(Number(raw))) value = Number(raw);
  else {
    try {
      value = JSON.parse(raw);
    } catch {
      value = raw;
    }
  }

  await upsertSetting(
    { key, value, description },
    { userId: user.id, email: user.email },
  );
  revalidatePath("/settings");
}

export default async function SettingsPage() {
  await requirePermission("settings.manage");
  const settings = await listSettings();

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-zinc-900">Settings</h2>
        <p className="text-sm text-zinc-500">
          System-wide configuration (tax, currency, feature flags) · {settings.length} keys
        </p>
      </div>

      <Card>
        <CardContent className="p-4">
          <form action={saveSetting} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600">
              Key
              <input
                name="key"
                required
                placeholder="e.g. tax.rate"
                className="h-9 w-48 rounded-md border border-zinc-200 bg-white px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600">
              Value
              <input
                name="value"
                required
                placeholder="string, number, true/false, or JSON"
                className="h-9 w-64 rounded-md border border-zinc-200 bg-white px-3 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600">
              Description
              <input
                name="description"
                placeholder="optional"
                className="h-9 w-48 rounded-md border border-zinc-200 bg-white px-3 text-sm"
              />
            </label>
            <button
              type="submit"
              className="h-9 rounded-md bg-zinc-900 px-4 text-sm font-medium text-white"
            >
              Save
            </button>
          </form>
        </CardContent>
      </Card>

      {settings.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-zinc-500">
            No settings yet. Add one above.
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-2">Key</th>
                <th className="px-4 py-2">Value</th>
                <th className="px-4 py-2">Description</th>
                <th className="px-4 py-2">Updated</th>
              </tr>
            </thead>
            <tbody>
              {settings.map((s) => (
                <tr key={s.key} className="border-b border-zinc-100 last:border-0">
                  <td className="px-4 py-2 font-mono text-xs text-zinc-800">{s.key}</td>
                  <td className="px-4 py-2 font-mono text-xs text-zinc-600">
                    {JSON.stringify(s.value)}
                  </td>
                  <td className="px-4 py-2 text-zinc-600">{s.description ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-zinc-500">
                    {s.updatedAt.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
