import "server-only";
import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { NotFoundError, ValidationError } from "@/lib/errors";
import type {
  CreateCategoryInput,
  CreateProductFileInput,
  CreateProductInput,
  CreateSpecInput,
  ProductListQuery,
  UpdateCategoryInput,
  UpdateProductInput,
  UpdateSpecInput,
} from "@/lib/products/schemas";

export type ProductActor = {
  id: string;
};

export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pageCount: number;
};

const productListSelect = {
  id: true,
  sku: true,
  name: true,
  description: true,
  productType: true,
  categoryId: true,
  subcategory: true,
  material: true,
  lengthMm: true,
  widthMm: true,
  heightMm: true,
  customAttributes: true,
  priceEur: true,
  currency: true,
  minOrderQty: true,
  availability: true,
  isActive: true,
  notes: true,
  archivedAt: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: { id: true, name: true, slug: true },
  },
} as const;

export type ProductListItem = Prisma.ProductGetPayload<{
  select: typeof productListSelect;
}>;

const productDetailInclude = {
  category: true,
  specifications: {
    orderBy: [
      { group: "asc" as const },
      { sortOrder: "asc" as const },
      { label: "asc" as const },
    ],
  },
  files: { orderBy: { createdAt: "desc" as const } },
} satisfies Prisma.ProductInclude;

export async function listProducts(query: ProductListQuery): Promise<Paged<ProductListItem>> {
  const where: Prisma.ProductWhereInput = {
    deletedAt: null,
    ...(query.status === "active"
      ? { isActive: true, archivedAt: null }
      : query.status === "archived"
        ? { archivedAt: { not: null } }
        : {}),
    ...(query.productType ? { productType: query.productType } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.availability ? { availability: query.availability } : {}),
    ...(query.q
      ? {
          OR: [
            { sku: { contains: query.q, mode: "insensitive" } },
            { name: { contains: query.q, mode: "insensitive" } },
            { description: { contains: query.q, mode: "insensitive" } },
            { material: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: productListSelect,
      orderBy: { [query.sort]: query.dir },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return {
    items,
    total,
    page: query.page,
    limit: query.pageSize,
    pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function getProduct(id: string) {
  const product = await prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: productDetailInclude,
  });
  if (!product) {
    throw new NotFoundError("Product not found");
  }
  return product;
}

export async function createProduct(input: CreateProductInput) {
  const existing = await prisma.product.findUnique({
    where: { sku: input.sku },
    select: { id: true },
  });
  if (existing) {
    throw new ValidationError("A product with this SKU already exists");
  }

  if (input.categoryId) {
    const category = await prisma.productCategory.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new ValidationError("Category not found");
    }
  }

  return prisma.product.create({
    data: {
      sku: input.sku,
      name: input.name,
      description: input.description,
      productType: input.productType,
      categoryId: input.categoryId,
      subcategory: input.subcategory,
      material: input.material,
      lengthMm: input.lengthMm,
      widthMm: input.widthMm,
      heightMm: input.heightMm,
      customAttributes: (input.customAttributes ?? undefined) as Prisma.InputJsonValue | undefined,
      priceEur: input.priceEur,
      currency: input.currency,
      minOrderQty: input.minOrderQty,
      availability: input.availability,
      isActive: input.isActive,
      notes: input.notes,
    },
    include: productDetailInclude,
  });
}

export async function updateProduct(id: string, input: UpdateProductInput) {
  await getProduct(id);

  if (input.sku) {
    const clash = await prisma.product.findUnique({
      where: { sku: input.sku },
      select: { id: true },
    });
    if (clash && clash.id !== id) {
      throw new ValidationError("A product with this SKU already exists");
    }
  }

  if (input.categoryId) {
    const category = await prisma.productCategory.findUnique({
      where: { id: input.categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new ValidationError("Category not found");
    }
  }

  const data: Prisma.ProductUpdateInput = {};
  if (input.sku !== undefined) data.sku = input.sku;
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.productType !== undefined) data.productType = input.productType;
  if (input.categoryId !== undefined) {
    data.category = input.categoryId
      ? { connect: { id: input.categoryId } }
      : { disconnect: true };
  }
  if (input.subcategory !== undefined) data.subcategory = input.subcategory;
  if (input.material !== undefined) data.material = input.material;
  if (input.lengthMm !== undefined) data.lengthMm = input.lengthMm;
  if (input.widthMm !== undefined) data.widthMm = input.widthMm;
  if (input.heightMm !== undefined) data.heightMm = input.heightMm;
  if (input.customAttributes !== undefined) {
    data.customAttributes = (input.customAttributes ?? undefined) as Prisma.InputJsonValue | undefined;
  }
  if (input.priceEur !== undefined) data.priceEur = input.priceEur;
  if (input.currency !== undefined) data.currency = input.currency;
  if (input.minOrderQty !== undefined) data.minOrderQty = input.minOrderQty;
  if (input.availability !== undefined) data.availability = input.availability;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  if (input.notes !== undefined) data.notes = input.notes;

  if (Object.keys(data).length === 0) {
    return getProduct(id);
  }

  return prisma.product.update({
    where: { id },
    data,
    include: productDetailInclude,
  });
}

/** Soft-delete: never hard-delete product history. */
export async function archiveProduct(id: string, archived: boolean) {
  await getProduct(id);
  return prisma.product.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
    include: productDetailInclude,
  });
}

export async function setProductActive(id: string, isActive: boolean) {
  await getProduct(id);
  return prisma.product.update({
    where: { id },
    data: { isActive },
    include: productDetailInclude,
  });
}

/* ---------- Categories (admin-managed) ---------- */

export async function listCategories(includeInactive = true) {
  return prisma.productCategory.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true, children: true } } },
  });
}

export async function createCategory(input: CreateCategoryInput) {
  const slugClash = await prisma.productCategory.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
  if (slugClash) {
    throw new ValidationError("A category with this slug already exists");
  }

  if (input.parentId) {
    const parent = await prisma.productCategory.findUnique({
      where: { id: input.parentId },
      select: { id: true },
    });
    if (!parent) {
      throw new ValidationError("Parent category not found");
    }
  }

  return prisma.productCategory.create({
    data: {
      name: input.name,
      slug: input.slug,
      description: input.description,
      parentId: input.parentId,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    },
  });
}

export async function updateCategory(id: string, input: UpdateCategoryInput) {
  const existing = await prisma.productCategory.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError("Category not found");
  }

  if (input.slug && input.slug !== existing.slug) {
    const slugClash = await prisma.productCategory.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (slugClash) {
      throw new ValidationError("A category with this slug already exists");
    }
  }

  if (input.parentId === id) {
    throw new ValidationError("A category cannot be its own parent");
  }

  const data: Prisma.ProductCategoryUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.slug !== undefined) data.slug = input.slug;
  if (input.description !== undefined) data.description = input.description;
  if (input.parentId !== undefined) {
    data.parent = input.parentId
      ? { connect: { id: input.parentId } }
      : { disconnect: true };
  }
  if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
  if (input.isActive !== undefined) data.isActive = input.isActive;

  if (Object.keys(data).length === 0) {
    return existing;
  }

  return prisma.productCategory.update({ where: { id }, data });
}

/* ---------- Flexible specifications ---------- */

export async function listSpecs(productId: string) {
  await getProduct(productId);
  return prisma.productSpecification.findMany({
    where: { productId },
    orderBy: [{ group: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
  });
}

export async function createSpec(productId: string, input: CreateSpecInput) {
  await getProduct(productId);

  const keyClash = await prisma.productSpecification.findUnique({
    where: { productId_key: { productId, key: input.key } },
    select: { id: true },
  });
  if (keyClash) {
    throw new ValidationError("A specification with this key already exists");
  }

  return prisma.productSpecification.create({
    data: {
      productId,
      key: input.key,
      label: input.label,
      value: input.value || null,
      group: input.group || null,
      sortOrder: input.sortOrder,
    },
  });
}

export async function updateSpec(id: string, input: UpdateSpecInput) {
  const existing = await prisma.productSpecification.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError("Specification not found");
  }

  const data: Prisma.ProductSpecificationUpdateInput = {};
  if (input.key !== undefined && input.key !== existing.key) {
    const keyClash = await prisma.productSpecification.findUnique({
      where: { productId_key: { productId: existing.productId, key: input.key } },
      select: { id: true },
    });
    if (keyClash) {
      throw new ValidationError("A specification with this key already exists");
    }
    data.key = input.key;
  }
  if (input.label !== undefined) data.label = input.label;
  if (input.value !== undefined) data.value = input.value || null;
  if (input.group !== undefined) data.group = input.group || null;
  if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;

  if (Object.keys(data).length === 0) {
    return existing;
  }

  return prisma.productSpecification.update({ where: { id }, data });
}

export async function deleteSpec(id: string) {
  const existing = await prisma.productSpecification.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError("Specification not found");
  }
  await prisma.productSpecification.delete({ where: { id } });
  return { id };
}

/* ---------- Files (metadata only; storage backend pluggable) ---------- */

export async function listFiles(productId: string) {
  await getProduct(productId);
  return prisma.productFile.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
  });
}

export async function createFile(productId: string, input: CreateProductFileInput) {
  await getProduct(productId);
  return prisma.productFile.create({
    data: {
      productId,
      kind: input.kind,
      fileName: input.fileName,
      mimeType: input.mimeType || null,
      sizeBytes: input.sizeBytes,
      storageKey: input.storageKey || null,
      url: input.url || null,
    },
  });
}

export async function deleteFile(id: string) {
  const existing = await prisma.productFile.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError("File not found");
  }
  await prisma.productFile.delete({ where: { id } });
  return { id };
}
