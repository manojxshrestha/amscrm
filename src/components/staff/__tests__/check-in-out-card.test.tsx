// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { CheckInOutCard } from "@/components/staff/check-in-out-card";
import type { MyAttendanceToday } from "@/lib/staff/schemas";

const refresh = vi.fn();
const toast = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ toast }),
}));

const base: MyAttendanceToday = {
  hasStaffProfile: true,
  staffId: "st1",
  staffName: "Ana Papadaki",
  date: "2026-09-23",
  checkIn: null,
  checkOut: null,
  status: null,
  workMinutes: null,
  lateMinutes: null,
  earlyLeaveMinutes: null,
  canCheckIn: true,
  canCheckOut: false,
  isComplete: false,
};

beforeEach(() => {
  refresh.mockClear();
  toast.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("CheckInOutCard", () => {
  it("shows message when there is no staff profile", () => {
    render(
      <CheckInOutCard
        initial={{ ...base, hasStaffProfile: false, canCheckIn: false, staffId: null, staffName: null }}
      />,
    );
    expect(screen.getByText(/no staff profile is linked/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /check in/i })).not.toBeInTheDocument();
  });

  it("shows check-in button when not checked in", () => {
    render(<CheckInOutCard initial={base} />);
    expect(screen.getByRole("button", { name: /check in/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /check out/i })).not.toBeInTheDocument();
    expect(screen.getByText(/not checked in yet/i)).toBeInTheDocument();
  });

  it("shows check-out button when checked in", () => {
    render(
      <CheckInOutCard
        initial={{
          ...base,
          checkIn: "2026-09-23T08:00:00.000Z",
          status: "present",
          canCheckIn: false,
          canCheckOut: true,
        }}
      />,
    );
    expect(screen.getByRole("button", { name: /check out/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^check in$/i })).not.toBeInTheDocument();
  });

  it("shows complete state after both punches", () => {
    render(
      <CheckInOutCard
        initial={{
          ...base,
          checkIn: "2026-09-23T08:00:00.000Z",
          checkOut: "2026-09-23T16:00:00.000Z",
          status: "present",
          workMinutes: 480,
          canCheckIn: false,
          canCheckOut: false,
          isComplete: true,
        }}
      />,
    );
    expect(screen.getByText(/checked out for today/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /check/i })).not.toBeInTheDocument();
  });

  it("POSTs check-in and refreshes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CheckInOutCard initial={base} />);
    fireEvent.click(screen.getByRole("button", { name: /check in/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/attendance/me",
        expect.objectContaining({ method: "POST" }),
      );
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    expect(toast).toHaveBeenCalledWith("success", "Checked in", expect.any(String));
  });

  it("shows error when check-in fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: "Already checked in for today" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CheckInOutCard initial={base} />);
    fireEvent.click(screen.getByRole("button", { name: /check in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Already checked in for today");
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
