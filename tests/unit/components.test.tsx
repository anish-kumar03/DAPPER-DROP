import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BrandLogo } from "@/components/common/brand-mark";
import { ErrorFallback } from "@/components/common/error-fallback";
import { RatingDisplay } from "@/components/common/rating-display";
import { StockBadge } from "@/components/common/stock-badge";
import { ToastProvider } from "@/components/common/toast-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { ProductCard } from "@/features/catalog/components/product-card";
import { DEMO_FIXTURE_PRODUCTS } from "@/features/catalog/data/fixtures";
import { SavedDealsProvider } from "@/features/saved/saved-deals-context";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

describe("Phase 02 UI components", () => {
  it("renders Dapper Drop brand lockup and tagline", () => {
    render(<BrandLogo variant="full" />);
    expect(screen.getByText(/DAPPER/i)).toBeInTheDocument();
    expect(screen.getByText("Style Drops. Smarter Finds.")).toBeInTheDocument();
  });

  it("renders accessible global header with departments and saved link", () => {
    render(
      <SavedDealsProvider>
        <ToastProvider>
          <SiteHeader />
        </ToastProvider>
      </SavedDealsProvider>,
    );

    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Clothing$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Shoes$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Accessories$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Grooming$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Saved deals/i })).toHaveAttribute(
      "href",
      "/saved",
    );
  });

  it("renders ProductCard with Save Deal toggle and external retailer CTA", () => {
    const sample = DEMO_FIXTURE_PRODUCTS[0];
    expect(sample).toBeDefined();
    if (!sample) return;

    window.localStorage.clear();

    render(
      <SavedDealsProvider>
        <ToastProvider>
          <ProductCard product={sample} />
        </ToastProvider>
      </SavedDealsProvider>,
    );

    expect(screen.getByText(sample.title)).toBeInTheDocument();
    expect(screen.getByText(sample.brand)).toBeInTheDocument();
    expect(screen.getByText(/Sample fixture price/i)).toBeInTheDocument();

    const retailerLink = screen.getByRole("link", {
      name: new RegExp(`Visit partner retailer for ${sample.title}`, "i"),
    });
    expect(retailerLink).toHaveAttribute("rel", "noopener noreferrer sponsored");

    const saveBtn = screen.getByRole("button", { name: /Save Deal/i });
    expect(saveBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(saveBtn);
    expect(screen.getByRole("button", { name: /Saved/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("renders honest pending message when RatingDisplay receives null", () => {
    render(<RatingDisplay rating={null} />);
    expect(screen.getByText(/Verified rating pending live feed/i)).toBeInTheDocument();
  });

  it("renders stock status badges consistently", () => {
    render(<StockBadge status="low_stock" />);
    expect(screen.getByText("Low Stock")).toBeInTheDocument();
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
