import Link from "next/link";

import { requirePermission } from "@/lib/rbac/session";
import { listCategories } from "@/lib/products/service";
import { ProductForm } from "@/components/products/product-form";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requirePermission("products.create");
  const categories = await listCategories(true);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">New product</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Add a product to the catalogue</p>
        </div>
        <Link href="/products" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          Back to products
        </Link>
      </div>

      <div className="max-w-3xl rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <ProductForm
          mode="create"
          categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
        />
      </div>
    </div>
  );
}
