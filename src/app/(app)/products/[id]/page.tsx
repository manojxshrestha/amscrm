import Link from "next/link";

import { requirePermission } from "@/lib/rbac/session";
import { getProduct, listCategories } from "@/lib/products/service";
import { ProductForm } from "@/components/products/product-form";
import {
  ProductCustomAttributesPanel,
  ProductFilesPanel,
  ProductOverviewPanel,
  ProductSpecsPanel,
} from "@/components/products/product-detail-panels";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("products.view");
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getProduct(id),
    listCategories(true),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold tracking-tight">{product.name}</h2>
            <code className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700">
              {product.sku}
            </code>
          </div>
          <p className="text-sm text-zinc-500">Product catalogue entry</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/products" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Back to products
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <ProductOverviewPanel product={product} />
          <ProductSpecsPanel specs={product.specifications} />
          <ProductCustomAttributesPanel value={product.customAttributes} />
        </div>
        <div className="space-y-6">
          <ProductFilesPanel files={product.files} />
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-zinc-900">Edit product</h3>
            <ProductForm
              mode="edit"
              productId={product.id}
              categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
              defaultValues={{
                sku: product.sku,
                name: product.name,
                description: product.description ?? undefined,
                productType: product.productType,
                categoryId: product.categoryId ?? undefined,
                subcategory: product.subcategory ?? undefined,
                material: product.material ?? undefined,
                lengthMm: product.lengthMm,
                widthMm: product.widthMm,
                heightMm: product.heightMm,
                priceEur: product.priceEur !== null ? Number(product.priceEur) : null,
                minOrderQty: product.minOrderQty,
                availability: product.availability,
                isActive: product.isActive,
                notes: product.notes ?? undefined,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
