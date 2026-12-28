import { Suspense } from "react";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { VerifyOtpCard } from "@/features/auth/components/verify-otp-card";

export const metadata: Metadata = {
  title: "Verify OTP",
  description:
    "Enter your 6-digit email or Indian +91 SMS verification code for Dapper Drop.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function VerifyOtpPage() {
  return (
    <div className="dd-container space-y-8 py-8 sm:py-12">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Sign In", href: "/login" },
          { label: "Verify OTP" },
        ]}
      />
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-md animate-pulse rounded-2xl border border-border bg-white p-8" />
        }
      >
        <VerifyOtpCard />
      </Suspense>
    </div>
  );
}
