// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { LeaveTypesPanel } from "@/components/staff/leave-types-panel";

const refresh = vi.fn();
const toast = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast }),
}));

beforeEach(() => {
  refresh.mockClear();
  toast.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const types = [
  {
    id: "lt1",
    name: "Annual",
    payType: "paid",
    defaultDays: 20,
    isActive: true,
    requestCount: 3,
  },
  {
    id: "lt2",
    name: "Unpaid personal",
    payType: "unpaid",
    defaultDays: null,
    isActive: false,
  },
];

describe("LeaveTypesPanel", () => {
  it("lists leave types with badges", () => {
    render(<LeaveTypesPanel types={types} />);
    expect(screen.getByText("Annual")).toBeInTheDocument();
    expect(screen.getByText("Unpaid personal")).toBeInTheDocument();
    expect(screen.getByText("Inactive")).toBeInTheDocument();
    expect(screen.getByText("20d default")).toBeInTheDocument();
    expect(screen.getByText("3 requests")).toBeInTheDocument();
  });

  it("shows empty state", () => {
    render(<LeaveTypesPanel types={[]} />);
    expect(screen.getByText(/no leave types yet/i)).toBeInTheDocument();
  });

  it("creates a leave type via POST", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<LeaveTypesPanel types={types} />);
    fireEvent.click(screen.getByRole("button", { name: /add type/i }));

    fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: "Maternity" } });
    fireEvent.change(screen.getByLabelText(/pay type/i), { target: { value: "paid" } });
    fireEvent.change(screen.getByLabelText(/default days/i), {
      target: { value: "90" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/leave-types",
        expect.objectContaining({ method: "POST" }),
      );
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ name: "Maternity", payType: "paid", defaultDays: 90 });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    expect(toast).toHaveBeenCalledWith("success", "Leave type created", "Maternity");
  });

  it("shows error when create fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        error: { message: "A leave type with this name already exists" },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<LeaveTypesPanel types={types} />);
    fireEvent.click(screen.getByRole("button", { name: /add type/i }));
    fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: "Annual" } });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "A leave type with this name already exists",
      );
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("toggles active state via PATCH", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<LeaveTypesPanel types={types} />);
    const buttons = screen.getAllByRole("button", { name: /deactivate|activate/i });
    fireEvent.click(buttons[0]);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/leave-types/lt1",
        expect.objectContaining({ method: "PATCH" }),
      );
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toEqual({ isActive: false });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
  });
});
