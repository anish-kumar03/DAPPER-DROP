import type { Metadata } from "next";
import { Breadcrumb } from "@/components/common/breadcrumb";
import { AuthFormCard } from "@/features/auth/components/auth-form-card";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a Dapper Drop account for saved drops and price alerts.",
};

export default function RegisterPage() {
  return (
    <div className="dd-container space-y-8 py-8 sm:py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Create Account" }]} />
      <AuthFormCard mode="register" />
    </div>
  );
}
