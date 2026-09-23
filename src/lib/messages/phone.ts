/**
 * Phone normalisation + matching for social inbox ↔ lead/customer linking.
 * Assumption: Cyprus-centric numbers (+357 / 0…); match compares digit tails.
 */

export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7) return null;
  // Strip international 00 prefix; keep leading country code without +
  if (digits.startsWith("00")) return digits.slice(2);
  return digits;
}

/** Digit forms that may appear on Lead/Customer/Contact.phone rows. */
export function phoneCandidates(raw: string | null | undefined): string[] {
  const n = normalizePhone(raw);
  if (!n) return [];
  const forms = new Set<string>([n]);
  if (n.startsWith("357") && n.length >= 10) {
    forms.add(n.slice(3)); // 35799123456 → 99123456
    forms.add(`0${n.slice(3)}`); // → 099123456
  }
  if (n.startsWith("0") && n.length >= 9) {
    forms.add(`357${n.slice(1)}`);
    forms.add(n.slice(1));
  }
  if (n.length >= 8) {
    forms.add(n.slice(-8));
  }
  return [...forms];
}

/**
 * Prisma OR fragment matching any candidate form on a phone column.
 * Uses endsWith so partial-stored numbers still hit.
 */
export function phoneWhereOr(raw: string | null | undefined, field = "phone") {
  const forms = phoneCandidates(raw);
  if (forms.length === 0) return null;
  return {
    OR: forms.map((f) => ({
      [field]: { endsWith: f },
    })),
  } as const;
}
