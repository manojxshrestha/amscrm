import { Badge } from "@/components/ui/badge";
import {
  ActiveBadge,
  AvailabilityBadge,
  FileKindBadge,
  formatPrice,
} from "@/components/products/badges";

type ProductDetail = {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  productType: string;
  subcategory: string | null;
  material: string | null;
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
  customAttributes: unknown;
  priceEur: unknown;
  currency: string;
  minOrderQty: number | null;
  availability: string;
  isActive: boolean;
  notes: string | null;
  archivedAt: Date | null;
  category: { id: string; name: string } | null;
  specifications: {
    id: string;
    key: string;
    label: string;
    value: string | null;
    group: string | null;
    sortOrder: number;
  }[];
  files: {
    id: string;
    kind: string;
    fileName: string;
    mimeType: string | null;
    sizeBytes: number | null;
    url: string | null;
    createdAt: Date;
  }[];
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right font-medium text-zinc-900 dark:text-zinc-100">{value}</dd>
    </div>
  );
}

export function ProductOverviewPanel({ product }: { product: ProductDetail }) {
  const dims =
    product.lengthMm || product.widthMm || product.heightMm
      ? [product.lengthMm, product.widthMm, product.heightMm]
          .filter((v): v is number => v != null)
          .join(" × ") + " mm"
      : "—";

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Overview</h3>
        <div className="flex gap-2">
          <ActiveBadge isActive={product.isActive} archived={!!product.archivedAt} />
          <AvailabilityBadge value={product.availability} />
        </div>
      </div>
      <dl className="divide-y divide-zinc-100">
        <Row label="SKU" value={<code className="text-xs">{product.sku}</code>} />
        <Row label="Type" value={<Badge variant={product.productType === "custom" ? "default" : "secondary"}>{product.productType === "custom" ? "Custom Made" : "Off The Shelf"}</Badge>} />
        <Row label="Category" value={product.category?.name ?? "—"} />
        <Row label="Subcategory" value={product.subcategory ?? "—"} />
        <Row label="Material" value={product.material ?? "—"} />
        <Row label="Dimensions" value={dims} />
        <Row label="Price" value={formatPrice(product.priceEur as string | number | null, product.currency)} />
        <Row label="Min order qty" value={product.minOrderQty ?? "—"} />
      </dl>
      {product.description ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Description</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{product.description}</p>
        </div>
      ) : null}
      {product.notes ? (
        <div className="mt-4 border-t border-zinc-100 pt-3">
          <p className="text-xs font-medium text-zinc-500">Internal notes</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-zinc-700 dark:text-zinc-300">{product.notes}</p>
        </div>
      ) : null}
    </div>
  );
}

export function ProductSpecsPanel({ specs }: { specs: ProductDetail["specifications"] }) {
  const groups = new Map<string, ProductDetail["specifications"]>();
  for (const s of specs) {
    const key = s.group ?? "General";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Specifications</h3>
      {specs.length === 0 ? (
        <p className="text-sm text-zinc-500">
          No specifications yet. Flexible key/value specs can be added without schema changes.
        </p>
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([group, items]) => (
            <div key={group}>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500">{group}</p>
              <dl className="divide-y divide-zinc-100">
                {items.map((s) => (
                  <div key={s.id} className="flex items-start justify-between gap-4 py-2 text-sm">
                    <dt className="text-zinc-500">{s.label}</dt>
                    <dd className="text-right font-medium text-zinc-900 dark:text-zinc-100">{s.value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductFilesPanel({ files }: { files: ProductDetail["files"] }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Files</h3>
      {files.length === 0 ? (
        <p className="text-sm text-zinc-500">No images or documents linked yet.</p>
      ) : (
        <ul className="divide-y divide-zinc-100">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">{f.fileName}</p>
                <p className="text-xs text-zinc-500">
                  {f.mimeType ?? "unknown type"}
                  {f.sizeBytes ? ` · ${(f.sizeBytes / 1024).toFixed(1)} KB` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <FileKindBadge kind={f.kind} />
                {f.url ? (
                  <a href={f.url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline">
                    Open
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProductCustomAttributesPanel({ value }: { value: unknown }) {
  const entries =
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.entries(value as Record<string, unknown>)
      : [];

  if (entries.length === 0) return null;

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Custom packaging attributes</h3>
      <dl className="divide-y divide-zinc-100">
        {entries.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 py-2 text-sm">
            <dt className="text-zinc-500">{k}</dt>
            <dd className="text-right font-medium text-zinc-900 dark:text-zinc-100">
              {typeof v === "string" || typeof v === "number" || typeof v === "boolean"
                ? String(v)
                : JSON.stringify(v)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
