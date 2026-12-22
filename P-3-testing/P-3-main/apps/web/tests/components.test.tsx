import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BloodGroupChip, PriorityBadge, QueryState, StatusBadge } from "../src/general/components/clinical";
import { ChipRadio, Field, fieldA11y } from "../src/general/components/form";
import { EmptyState, ErrorAlert, ListSkeleton } from "../src/general/components/states";
import { ErrorBoundary } from "../src/general/components/ErrorBoundary";
import { daysLeft, fulfilmentSteps, nextStep } from "../src/roles/blood-bank/shared";
import { awaitingReview, pendingOrders } from "../src/roles/lab/hooks";
import type { BankOffer, LabUnit } from "../src/lib/api";

describe("clinical badges and query states", () => {
  it("renders human labels for request status and priority", () => {
    render(
      <>
        <StatusBadge status="InFulfilment" />
        <StatusBadge status="CancelRequested" />
        <BloodGroupChip group="AB+" />
      </>,
    );
    expect(screen.getByText("In Fulfilment")).toBeInTheDocument();
    expect(screen.getByText("Cancel Requested")).toBeInTheDocument();
    expect(screen.getByText("AB+")).toBeInTheDocument();
  });

  it("priority badge uses the shared message labels", () => {
    const { container } = render(<PriorityBadge priority="emergency" />);
    expect(container.textContent?.length).toBeGreaterThan(0);
  });

  it("QueryState shows exactly one of loading/error/empty, or nothing", () => {
    const { rerender, container } = render(
      <QueryState isLoading isError={false} isEmpty={false} />,
    );
    expect(container.textContent?.length).toBeGreaterThan(0);
    rerender(<QueryState isLoading={false} isError isEmpty={false} />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    rerender(<QueryState isLoading={false} isError={false} isEmpty />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    rerender(<QueryState isLoading={false} isError={false} isEmpty={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("form Field", () => {
  it("shows hint when valid, error alert when invalid, and marks required", () => {
    const { rerender } = render(
      <Field label="Quantity" htmlFor="qty" required hint="1 to 20">
        <input id="qty" />
      </Field>,
    );
    expect(screen.getByText(/Quantity/)).toBeInTheDocument();
    expect(screen.getByText("1 to 20")).toBeInTheDocument();

    rerender(
      <Field label="Quantity" htmlFor="qty" required hint="1 to 20" error="Too many">
        <input {...fieldA11y("qty", true)} />
      </Field>,
    );
    expect(screen.queryByText("1 to 20")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Too many");
    expect(screen.getByLabelText(/Quantity/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Quantity/)).toHaveAttribute(
      "aria-describedby",
      "qty-error",
    );
  });

  it("fieldA11y only adds aria attributes when there is an error", () => {
    expect(fieldA11y("x", false)).toEqual({
      id: "x",
      "aria-invalid": undefined,
      "aria-describedby": undefined,
    });
  });

  it("ChipRadio is a real radio the user can select", async () => {
    const user = userEvent.setup();
    render(
      <ChipRadio
        label="Urgent"
        value="urgent"
        inputProps={{ name: "priority", onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn() }}
      />,
    );
    const radio = screen.getByRole("radio", { name: "Urgent" });
    await user.click(screen.getByText("Urgent"));
    expect(radio).toBeChecked();
  });
});

describe("states", () => {
  it("ErrorAlert retry button only appears with a handler and calls it", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(<ErrorAlert message="Failed" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    rerender(<ErrorAlert message="Failed" retryLabel="Retry" onRetry={onRetry} />);
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("ListSkeleton is aria-busy with the requested rows; EmptyState shows its text", () => {
    const { container } = render(<ListSkeleton rows={5} />);
    expect(container.querySelector("[aria-busy='true']")?.children).toHaveLength(5);
    render(<EmptyState icon="inbox" title="Nothing here" body="Check back later" />);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.getByText("Check back later")).toBeInTheDocument();
  });
});

describe("ErrorBoundary", () => {
  it("shows a fallback instead of crashing the page", () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const Boom = () => {
      throw new Error("boom");
    };
    try {
      render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>,
      );

      expect(screen.getByText("500")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /home/i })).toHaveAttribute("href", "/");
    } finally {
      consoleSpy.mockRestore();
    }
  });
});

describe("blood-bank fulfilment steps (display only; server enforces gates)", () => {
  const offer = (patch: Partial<BankOffer>): BankOffer =>
    ({
      status: "approved",
      paperAuthorization: "pending",
      sample: null,
      units: [],
      ...patch,
    }) as BankOffer;

  it("starts at paper verification and advances step by step", () => {
    expect(nextStep(offer({}))).toBe("paper");
    expect(nextStep(offer({ paperAuthorization: "verified" }))).toBe("sample");
    expect(
      nextStep(
        offer({
          paperAuthorization: "verified",
          sample: { status: "received" } as unknown as BankOffer["sample"],
        }),
      ),
    ).toBe("typing");
  });

  it("crossmatch needs every unit compatible and reviewed", () => {
    const base = offer({
      paperAuthorization: "verified",
      sample: { status: "reviewed" } as unknown as BankOffer["sample"],
      units: [
        { crossmatch: { result: "compatible", reviewed: true } },
        { crossmatch: { result: "compatible", reviewed: false } },
      ] as BankOffer["units"],
    });
    expect(nextStep(base)).toBe("crossmatch");
    const done = offer({
      ...base,
      units: [
        { crossmatch: { result: "compatible", reviewed: true } },
      ] as BankOffer["units"],
    });
    expect(nextStep(done)).toBe("issue");
    expect(fulfilmentSteps(offer({ status: "received" })).every((s) => s.done)).toBe(true);
    expect(nextStep(offer({ status: "received" }))).toBeNull();
  });

  it("daysLeft rounds up and goes negative after expiry", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T00:00:00.000Z"));
    try {
      expect(daysLeft("2026-12-25T00:00:00.000Z")).toBe(3);
      expect(daysLeft("2026-12-22T12:00:00.000Z")).toBe(1);
      expect(daysLeft("2026-12-20T00:00:00.000Z")).toBe(-2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("lab queue helpers", () => {
  it("splits orders into pending vs awaiting review", () => {
    const unit = {
      orders: [
        { id: "1", current: null },
        { id: "2", current: { review: null } },
        { id: "3", current: { review: { decision: "confirmed" } } },
      ],
    } as unknown as LabUnit;
    expect(pendingOrders(unit).map((o) => o.id)).toEqual(["1"]);
    expect(awaitingReview(unit).map((o) => o.id)).toEqual(["2"]);
  });
});
