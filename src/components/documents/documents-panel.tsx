"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { inputClass, labelClass } from "@/components/ui/form-controls";
import type { DocumentEntityType } from "@/lib/documents/constants";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_CATEGORY_OPTIONS,
  documentCategoryLabel,
  formatDocumentDate,
  formatFileSize,
  type DocumentsPanelDocument,
} from "@/lib/documents/ui";

type Props = {
  entityType: DocumentEntityType;
  entityId: string;
  documents: DocumentsPanelDocument[];
  canUpload: boolean;
  canDelete: boolean;
};

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export function DocumentsPanel({
  entityType,
  entityId,
  documents,
  canUpload,
  canDelete,
}: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = e.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a file to upload");
      setBusy(false);
      return;
    }

    try {
      const fd = new FormData(form);
      fd.set("entityType", entityType);
      fd.set("entityId", entityId);
      const res = await fetch("/api/documents", { method: "POST", body: fd });
      if (!res.ok) {
        setError(await parseError(res, "Upload failed"));
        return;
      }
      form.reset();
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this file? This cannot be undone.")) return;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!res.ok) {
        setError(await parseError(res, "Delete failed"));
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Documents</CardTitle>
        <CardDescription>
          Design files, artwork, contracts and other attachments
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2">
          {documents.length === 0 ? (
            <li className="text-sm text-zinc-500">No documents yet.</li>
          ) : (
            documents.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-zinc-200 p-2 dark:border-zinc-700"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {doc.fileName}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {formatFileSize(doc.sizeBytes)}
                    {docCategorySuffix(doc.category)}
                    {" · "}
                    {formatDocumentDate(doc.createdAt)}
                    {doc.uploadedBy
                      ? ` · ${doc.uploadedBy.name ?? doc.uploadedBy.email}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <a
                    href={`/api/documents/${doc.id}/download`}
                    className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                    download={doc.fileName}
                  >
                    Download
                  </a>
                  {canDelete ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy || busyId === doc.id}
                      onClick={() => remove(doc.id)}
                    >
                      {busyId === doc.id ? "Deleting…" : "Delete"}
                    </Button>
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>

        {canUpload ? (
          <form
            onSubmit={upload}
            className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="doc-file" className={labelClass}>
                  File
                </label>
                <input
                  id="doc-file"
                  name="file"
                  type="file"
                  required
                  accept={DOCUMENT_ACCEPT}
                  className="block w-full text-sm text-zinc-700 file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-zinc-800 hover:file:bg-zinc-200 dark:text-zinc-300 dark:file:bg-zinc-800 dark:file:text-zinc-200 dark:hover:file:bg-zinc-700"
                />
              </div>
              <div>
                <label htmlFor="doc-category" className={labelClass}>
                  Category
                </label>
                <select
                  id="doc-category"
                  name="category"
                  defaultValue=""
                  className={inputClass}
                >
                  <option value="">Uncategorised</option>
                  {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-zinc-500">
              Images, PDF, Office, CSV, TXT or ZIP · max 10&nbsp;MB · content is
              verified server-side
            </p>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Uploading…" : "Upload"}
            </Button>
          </form>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function docCategorySuffix(category: string | null): string {
  const label = documentCategoryLabel(category);
  return label ? ` · ${label}` : "";
}
