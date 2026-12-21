import { Suspense } from "react";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { AuthFormCard } from "@/features/auth/components/auth-form-card";
import { NOINDEX_NOFOLLOW_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Passwordless Email OTP and Indian +91 Mobile OTP sign-in for Dapper Drop.",
  robots: NOINDEX_NOFOLLOW_ROBOTS,
};

export default function LoginPage() {
  return (
    <div className="dd-container space-y-8 py-8 sm:py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Sign In" }]} />
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-md animate-pulse rounded-2xl border border-border bg-white p-8" />
        }
      >
        <AuthFormCard mode="login" />
      </Suspense>
    </div>
  );
}
