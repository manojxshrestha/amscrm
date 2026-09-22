/** Product types (custom packaging vs off-the-shelf catalogue). */
export const PRODUCT_TYPES = [
  { value: "custom", label: "Custom Made" },
  { value: "off_the_shelf", label: "Off The Shelf" },
] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number]["value"];

/** Product availability (configurable status strings, not DB enums). */
export const PRODUCT_AVAILABILITY = [
  { value: "in_stock", label: "In Stock" },
  { value: "made_to_order", label: "Made To Order" },
  { value: "discontinued", label: "Discontinued" },
] as const;

export type ProductAvailability = (typeof PRODUCT_AVAILABILITY)[number]["value"];

/** Product file kinds (storage backend pluggable). */
export const PRODUCT_FILE_KINDS = [
  { value: "image", label: "Image" },
  { value: "document", label: "Document" },
  { value: "artwork", label: "Artwork" },
] as const;

export type ProductFileKind = (typeof PRODUCT_FILE_KINDS)[number]["value"];

/** Max length for free-text fields (validation + UI hints). */
export const PRODUCT_TEXT_MAX = {
  name: 200,
  sku: 64,
  notes: 4000,
  description: 4000,
  material: 200,
} as const;

/** Soft-delete / archive toggles (business history is never hard-deleted). */
export const PRODUCT_STATUS_FILTERS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All (including archived)" },
] as const;
