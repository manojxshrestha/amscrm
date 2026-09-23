// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { DocumentsPanel } from "@/components/documents/documents-panel";
import type { DocumentsPanelDocument } from "@/lib/documents/ui";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const doc: DocumentsPanelDocument = {
  id: "doc-1",
  fileName: "artwork-v2.png",
  mimeType: "image/png",
  sizeBytes: 2048,
  category: "artwork",
  createdAt: "2026-03-15T12:00:00.000Z",
  uploadedBy: { name: "Maria Ioannou", email: "maria@example.com" },
};

function renderPanel(props?: Partial<Parameters<typeof DocumentsPanel>[0]>) {
  return render(
    <DocumentsPanel
      entityType="lead"
      entityId="lead-1"
      documents={[]}
      canUpload={false}
      canDelete={false}
      {...props}
    />,
  );
}

beforeEach(() => {
  refresh.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DocumentsPanel", () => {
  it("shows empty state when there are no documents", () => {
    renderPanel();
    expect(screen.getByText("No documents yet.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /upload/i })).not.toBeInTheDocument();
  });

  it("lists documents with size, category and download link", () => {
    renderPanel({ documents: [doc] });
    expect(screen.getByText("artwork-v2.png")).toBeInTheDocument();
    expect(screen.getByText(/2\.0 KB/)).toBeInTheDocument();
    expect(screen.getByText(/Artwork/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /download/i })).toHaveAttribute(
      "href",
      "/api/documents/doc-1/download",
    );
  });

  it("hides upload form without canUpload", () => {
    renderPanel({ documents: [doc], canUpload: false });
    expect(screen.queryByLabelText(/^file$/i)).not.toBeInTheDocument();
  });

  it("shows upload form when canUpload", () => {
    renderPanel({ canUpload: true });
    expect(screen.getByLabelText(/^file$/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /upload/i })).toBeInTheDocument();
  });

  it("hides delete without canDelete", () => {
    renderPanel({ documents: [doc], canDelete: false });
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("deletes after confirm and refreshes", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    renderPanel({ documents: [doc], canDelete: true });
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    expect(confirmSpy).toHaveBeenCalled();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/documents/doc-1", {
        method: "DELETE",
      });
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
  });

  it("does not delete when confirm is cancelled", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    renderPanel({ documents: [doc], canDelete: true });
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces API error message on failed delete", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          error: { message: "Missing permission: documents.delete" },
        }),
      }),
    );

    renderPanel({ documents: [doc], canDelete: true });
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Missing permission: documents.delete",
      );
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
