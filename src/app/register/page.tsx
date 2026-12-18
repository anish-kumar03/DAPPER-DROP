import { Suspense } from "react";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { AuthFormCard } from "@/features/auth/components/auth-form-card";
import { NOINDEX_NOFOLLOW_ROBOTS } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create your passwordless Dapper Drop account via Email or +91 Mobile OTP.",
  robots: NOINDEX_NOFOLLOW_ROBOTS,
};

export default function RegisterPage() {
  return (
    <div className="dd-container space-y-8 py-8 sm:py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Create Account" }]} />
      <Suspense
        fallback={
          <div className="mx-auto h-96 max-w-md animate-pulse rounded-2xl border border-border bg-white p-8" />
        }
      >
        <AuthFormCard mode="register" />
      </Suspense>
    </div>
  );
}
