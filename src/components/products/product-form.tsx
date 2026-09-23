"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  inputClass,
  labelClass,
  selectClass,
  textareaClass,
} from "@/components/ui/form-controls";
import {
  PRODUCT_AVAILABILITY,
  PRODUCT_TYPES,
} from "@/lib/products/constants";

type CategoryOption = { id: string; name: string; slug: string };

type ProductFormProps = {
  mode: "create" | "edit";
  productId?: string;
  categories: CategoryOption[];
  defaultValues?: {
    sku?: string;
    name?: string;
    description?: string;
    productType?: string;
    categoryId?: string;
    subcategory?: string;
    material?: string;
    lengthMm?: number | null;
    widthMm?: number | null;
    heightMm?: number | null;
    priceEur?: number | null;
    minOrderQty?: number | null;
    availability?: string;
    isActive?: boolean;
    notes?: string;
  };
};

export function ProductForm({ mode, productId, categories, defaultValues }: ProductFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const form = new FormData(e.currentTarget);
    const num = (key: string) => {
      const raw = String(form.get(key) ?? "").trim();
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };

    const payload = {
      sku: String(form.get("sku") ?? "").trim(),
      name: String(form.get("name") ?? "").trim(),
      description: String(form.get("description") ?? "").trim() || undefined,
      productType: String(form.get("productType") ?? "off_the_shelf"),
      categoryId: String(form.get("categoryId") ?? "") || undefined,
      subcategory: String(form.get("subcategory") ?? "").trim() || undefined,
      material: String(form.get("material") ?? "").trim() || undefined,
      lengthMm: num("lengthMm"),
      widthMm: num("widthMm"),
      heightMm: num("heightMm"),
      priceEur: num("priceEur"),
      minOrderQty: num("minOrderQty"),
      availability: String(form.get("availability") ?? "made_to_order"),
      isActive: form.get("isActive") === "on",
      notes: String(form.get("notes") ?? "").trim() || undefined,
    };

    try {
      const url = mode === "create" ? "/api/products" : `/api/products/${productId}`;
      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not save product");
        setSaving(false);
        return;
      }
      const id = mode === "create" ? json?.data?.id : productId;
      router.push(id ? `/products/${id}` : "/products");
      router.refresh();
    } catch {
      setError("Network error — please try again");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="sku">
            SKU *
          </label>
          <input id="sku" name="sku" required defaultValue={defaultValues?.sku ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="name">
            Name *
          </label>
          <input id="name" name="name" required defaultValue={defaultValues?.name ?? ""} className={inputClass} />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={defaultValues?.description ?? ""}
          className={textareaClass}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="productType">
            Product type
          </label>
          <select
            id="productType"
            name="productType"
            defaultValue={defaultValues?.productType ?? "off_the_shelf"}
            className={selectClass}
          >
            {PRODUCT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="categoryId">
            Category
          </label>
          <select
            id="categoryId"
            name="categoryId"
            defaultValue={defaultValues?.categoryId ?? ""}
            className={selectClass}
          >
            <option value="">— None —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="subcategory">
            Subcategory
          </label>
          <input
            id="subcategory"
            name="subcategory"
            defaultValue={defaultValues?.subcategory ?? ""}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label className={labelClass} htmlFor="lengthMm">
            Length (mm)
          </label>
          <input id="lengthMm" name="lengthMm" type="number" step="any" min="0" defaultValue={defaultValues?.lengthMm ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="widthMm">
            Width (mm)
          </label>
          <input id="widthMm" name="widthMm" type="number" step="any" min="0" defaultValue={defaultValues?.widthMm ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="heightMm">
            Height (mm)
          </label>
          <input id="heightMm" name="heightMm" type="number" step="any" min="0" defaultValue={defaultValues?.heightMm ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="material">
            Material
          </label>
          <input id="material" name="material" defaultValue={defaultValues?.material ?? ""} className={inputClass} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label className={labelClass} htmlFor="priceEur">
            Price (EUR)
          </label>
          <input id="priceEur" name="priceEur" type="number" step="0.01" min="0" defaultValue={defaultValues?.priceEur ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="minOrderQty">
            Min order qty
          </label>
          <input id="minOrderQty" name="minOrderQty" type="number" step="1" min="1" defaultValue={defaultValues?.minOrderQty ?? ""} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="availability">
            Availability
          </label>
          <select
            id="availability"
            name="availability"
            defaultValue={defaultValues?.availability ?? "made_to_order"}
            className={selectClass}
          >
            {PRODUCT_AVAILABILITY.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end pb-2">
          <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={defaultValues?.isActive ?? true}
              className="h-4 w-4 rounded border-zinc-300"
            />
            Active
          </label>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="notes">
          Internal notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          defaultValue={defaultValues?.notes ?? ""}
          className={textareaClass}
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className={cn(buttonVariants({ size: "sm" }), "disabled:opacity-50")}
        >
          {saving ? "Saving…" : mode === "create" ? "Create product" : "Save changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
