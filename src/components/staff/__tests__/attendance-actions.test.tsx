// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CorrectAttendanceAction, MarkAttendanceForm } from "@/components/staff/attendance-actions";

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

describe("MarkAttendanceForm", () => {
  it("renders nothing without staff options", () => {
    const { container } = render(<MarkAttendanceForm staff={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens form and submits POST /api/attendance", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MarkAttendanceForm
        staff={[{ id: "st1", name: "Ana Papadaki" }]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /mark attendance/i }));

    const form = document.querySelector("form")!;
    const staffSelect = screen.getByDisplayValue("Select staff…") as HTMLSelectElement;
    fireEvent.change(staffSelect, { target: { value: "st1" } });
    fireEvent.change(screen.getByLabelText(/date \*/i), {
      target: { value: "2026-09-23" },
    });

    fireEvent.submit(form);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/attendance",
        expect.objectContaining({ method: "POST" }),
      );
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    expect(toast).toHaveBeenCalledWith("success", "Attendance saved", expect.any(String));
  });

  it("shows error when POST fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: "Staff member not found" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<MarkAttendanceForm staff={[{ id: "st1", name: "Ana" }]} />);
    fireEvent.click(screen.getByRole("button", { name: /mark attendance/i }));

    const form = document.querySelector("form")!;
    fireEvent.change(screen.getByDisplayValue("Select staff…"), {
      target: { value: "st1" },
    });
    fireEvent.change(screen.getByLabelText(/date/i), {
      target: { value: "2026-09-23" },
    });
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Staff member not found");
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("CorrectAttendanceAction", () => {
  const row = {
    id: "att1",
    date: "23 Sep 2026",
    checkIn: "2026-09-23T08:00:00.000Z",
    checkOut: null,
    status: "present",
    notes: null,
  };

  it("opens form and requires reason", () => {
    render(<CorrectAttendanceAction row={row} />);
    fireEvent.click(screen.getByRole("button", { name: /correct attendance/i }));
    const reason = screen.getByPlaceholderText(/why is this correction/i);
    expect(reason).toBeRequired();
    expect(screen.getByLabelText(/reason/i)).toBeInTheDocument();
  });

  it("PATCHes correction with reason and refreshes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CorrectAttendanceAction row={row} />);
    fireEvent.click(screen.getByRole("button", { name: /correct attendance/i }));

    fireEvent.change(screen.getByPlaceholderText(/why is this correction/i), {
      target: { value: "Forgot check-out" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/attendance/att1/correct",
        expect.objectContaining({ method: "PATCH" }),
      );
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.reason).toBe("Forgot check-out");
    expect(toast).toHaveBeenCalledWith("success", "Attendance corrected", expect.any(String));
  });

  it("shows server error on failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: "checkOut must be after checkIn" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CorrectAttendanceAction row={row} />);
    fireEvent.click(screen.getByRole("button", { name: /correct attendance/i }));
    fireEvent.change(screen.getByPlaceholderText(/why is this correction/i), {
      target: { value: "fix" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "checkOut must be after checkIn",
      );
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
