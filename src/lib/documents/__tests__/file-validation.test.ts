import { describe, expect, it } from "vitest";
import {
  extensionForMime,
  sanitizeFileName,
  sniffMime,
  validateUpload,
} from "@/lib/documents/file-validation";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70]);
const GIF = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0]);
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0]);
const ELF = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0]);
const TEXT = new TextEncoder().encode("hello packaging world\n");

describe("sniffMime", () => {
  it("detects common formats from magic bytes", () => {
    expect(sniffMime(PNG)).toBe("image/png");
    expect(sniffMime(JPEG)).toBe("image/jpeg");
    expect(sniffMime(GIF)).toBe("image/gif");
    expect(sniffMime(PDF)).toBe("application/pdf");
    expect(sniffMime(ZIP)).toBe("application/zip");
    expect(sniffMime(TEXT)).toBe("text/plain");
  });

  it("does not classify binaries as allowed types", () => {
    expect(sniffMime(ELF)).toBeNull();
  });
});

describe("sanitizeFileName", () => {
  it("strips path components", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\Users\\x\\design.png")).toBe("design.png");
    expect(sanitizeFileName("/var/tmp/artwork final.pdf")).toBe("artwork final.pdf");
  });

  it("removes control characters and unsafe symbols", () => {
    // control chars stripped; unsafe symbols replaced with _
    expect(sanitizeFileName("a\u0000b\u001fc<>.png")).toBe("abc__.png");
    expect(sanitizeFileName("we?ird|name.pdf")).toBe("we_ird_name.pdf");
  });

  it("falls back for empty or dot names", () => {
    expect(sanitizeFileName("")).toBe("file");
    expect(sanitizeFileName("..")).toBe("file");
    expect(sanitizeFileName(".")).toBe("file");
  });
});

describe("validateUpload", () => {
  it("accepts a real PNG with .png extension", () => {
    const result = validateUpload("box.png", PNG);
    expect(result.mimeType).toBe("image/png");
    expect(result.extension).toBe("png");
    expect(result.sizeBytes).toBe(PNG.length);
    expect(result.fileName).toBe("box.png");
  });

  it("accepts zip-family Office extension with PK magic", () => {
    const result = validateUpload("spec.docx", ZIP);
    expect(result.mimeType).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(result.extension).toBe("docx");
  });

  it("rejects disallowed extensions", () => {
    expect(() => validateUpload("evil.exe", PNG)).toThrow(/not allowed/i);
    expect(() => validateUpload("script.sh", TEXT)).toThrow(/not allowed/i);
    expect(() => validateUpload("noext", PNG)).toThrow(/not allowed/i);
  });

  it("rejects extension/content mismatch (PNG bytes named .pdf)", () => {
    expect(() => validateUpload("fake.pdf", PNG)).toThrow(/extension/i);
  });

  it("rejects executable content disguised as .png", () => {
    expect(() => validateUpload("evil.png", ELF)).toThrow(/content/i);
  });

  it("rejects empty files", () => {
    expect(() => validateUpload("empty.txt", new Uint8Array(0))).toThrow(/empty/i);
  });

  it("rejects files over the size cap", () => {
    const big = new Uint8Array(11 * 1024 * 1024);
    big.set(PDF);
    expect(() => validateUpload("big.pdf", big)).toThrow(/size limit/i);
  });

  it("accepts .csv content sniffing as text", () => {
    const csv = new TextEncoder().encode("a,b,c\n1,2,3\n");
    const result = validateUpload("data.csv", csv);
    expect(result.mimeType).toBe("text/csv");
    expect(result.extension).toBe("csv");
  });
});

describe("extensionForMime", () => {
  it("maps known MIME types", () => {
    expect(extensionForMime("image/png")).toBe("png");
    expect(extensionForMime("application/pdf")).toBe("pdf");
    expect(extensionForMime("application/x-nope")).toBeNull();
  });
});
