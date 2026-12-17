import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorFallback } from "@/components/common/error-fallback";
import { SiteHeader } from "@/components/layout/site-header";
import { CategoryShowcase } from "@/features/catalog/components/category-showcase";

describe("Core UI components", () => {
  it("renders all four Dapper Drop core verticals", () => {
    render(<CategoryShowcase />);

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /Built for men's style/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("Men's Fashion")).toBeInTheDocument();
    expect(screen.getByText("Everyday Essentials")).toBeInTheDocument();
    expect(screen.getByText("Footwear")).toBeInTheDocument();
    expect(screen.getByText("Deal Discovery")).toBeInTheDocument();
  });

  it("renders accessible primary navigation in SiteHeader", () => {
    render(<SiteHeader />);

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: /Primary navigation/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /System Health/i })).toHaveAttribute(
      "href",
      "/api/health",
    );
  });

  it("invokes retry callback and renders digest in ErrorFallback", () => {
    const onRetry = vi.fn();
    render(<ErrorFallback digest="ERR-XYZ-001" onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText(/Reference ID: ERR-XYZ-001/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
