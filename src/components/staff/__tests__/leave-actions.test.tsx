// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { LeaveRowActions } from "@/components/staff/leave-actions";
import { LeaveRequestForm } from "@/components/staff/leave-request-form";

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
  vi.restoreAllMocks();
});

describe("LeaveRowActions", () => {
  it("shows nothing actionable for cancelled leave", () => {
    render(<LeaveRowActions leaveId="l1" status="cancelled" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("shows approve and reject for pending leave", () => {
    render(<LeaveRowActions leaveId="l1" status="pending" />);
    expect(screen.getByRole("button", { name: /approve/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reject/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
  });

  it("shows only cancel for approved leave", () => {
    render(<LeaveRowActions leaveId="l1" status="approved" />);
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
  });

  it("hides decide buttons when canDecide is false (employee self-cancel)", () => {
    render(<LeaveRowActions leaveId="l1" status="pending" canDecide={false} />);
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
  });

  it("approve PATCHes decide and refreshes", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "prompt").mockReturnValue(null);

    render(<LeaveRowActions leaveId="l1" status="pending" />);
    fireEvent.click(screen.getByRole("button", { name: /approve/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/leave/l1",
        expect.objectContaining({ method: "PATCH" }),
      );
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ action: "decide", status: "approved" });
    expect(toast).toHaveBeenCalledWith("success", "Leave approved", expect.any(String));
  });

  it("shows error when approve fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        error: { message: 'Cannot transition leave from "approved" to "approved"' },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<LeaveRowActions leaveId="l1" status="pending" />);
    fireEvent.click(screen.getByRole("button", { name: /approve/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/cannot transition/i);
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("cancel requires confirm and PATCHes cancel", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(window, "prompt").mockReturnValue("Plans changed");

    render(<LeaveRowActions leaveId="l1" status="approved" />);
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/leave/l1",
        expect.objectContaining({ method: "PATCH" }),
      );
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toMatchObject({ action: "cancel", reason: "Plans changed" });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
  });

  it("does not cancel when confirm is declined", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "confirm").mockReturnValue(false);

    render(<LeaveRowActions leaveId="l1" status="pending" />);
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("LeaveRequestForm", () => {
  const leaveTypes = [
    { id: "lt1", name: "Annual" },
    { id: "lt2", name: "Sick" },
  ];
  const staff = [
    { id: "st1", name: "Ana Papadaki" },
    { id: "st2", name: "Nikos Demetriou" },
  ];

  it("opens and hides staff select when fixedStaffId is set", () => {
    render(
      <LeaveRequestForm staff={staff} leaveTypes={leaveTypes} fixedStaffId="st1" />,
    );
    fireEvent.click(screen.getByRole("button", { name: /request leave/i }));
    expect(screen.queryByLabelText(/staff/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/leave type/i)).toBeInTheDocument();
  });

  it("shows message when there are no leave types", () => {
    render(<LeaveRequestForm staff={staff} leaveTypes={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /request leave/i }));
    expect(screen.getByText(/no active leave types/i)).toBeInTheDocument();
  });

  it("submits POST /api/leave with payload", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: {} }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <LeaveRequestForm staff={staff} leaveTypes={leaveTypes} fixedStaffId="st1" />,
    );
    fireEvent.click(screen.getByRole("button", { name: /request leave/i }));

    fireEvent.change(screen.getByLabelText(/leave type/i), {
      target: { value: "lt1" },
    });
    fireEvent.change(screen.getByLabelText(/from/i), {
      target: { value: "2026-10-01" },
    });
    fireEvent.change(screen.getByLabelText(/to/i), {
      target: { value: "2026-10-03" },
    });
    fireEvent.change(screen.getByLabelText(/reason/i), {
      target: { value: "Family trip" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/leave",
        expect.objectContaining({ method: "POST" }),
      );
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body).toEqual({
      staffId: "st1",
      leaveTypeId: "lt1",
      startDate: "2026-10-01",
      endDate: "2026-10-03",
      reason: "Family trip",
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalled();
    });
    expect(toast).toHaveBeenCalledWith("success", "Leave requested", expect.any(String));
  });

  it("shows server error on failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: "endDate must be on or after startDate" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <LeaveRequestForm staff={staff} leaveTypes={leaveTypes} fixedStaffId="st1" />,
    );
    fireEvent.click(screen.getByRole("button", { name: /request leave/i }));
    fireEvent.change(screen.getByLabelText(/leave type/i), {
      target: { value: "lt1" },
    });
    fireEvent.change(screen.getByLabelText(/from/i), {
      target: { value: "2026-10-05" },
    });
    fireEvent.change(screen.getByLabelText(/to/i), {
      target: { value: "2026-10-01" },
    });
    fireEvent.submit(document.querySelector("form")!);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "endDate must be on or after startDate",
      );
    });
    expect(refresh).not.toHaveBeenCalled();
  });
});
