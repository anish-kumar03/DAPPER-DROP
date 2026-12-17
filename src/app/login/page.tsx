import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { AuthFormCard } from "@/features/auth/components/auth-form-card";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Dapper Drop account.",
};

export default function LoginPage() {
  return (
    <div className="dd-container space-y-8 py-8 sm:py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Sign In" }]} />
      <AuthFormCard mode="login" />
    </div>
  );
}
