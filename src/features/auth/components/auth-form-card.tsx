"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { z } from "zod";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { emailSchema } from "@/lib/validation/common.schema";

const authSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").optional(),
  email: emailSchema,
  password: z.string().min(8, "Password must be at least 8 characters long.").max(128),
});

interface AuthFormCardProps {
  mode: "login" | "register";
}

export function AuthFormCard({ mode }: AuthFormCardProps) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isRegister = mode === "register";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = authSchema.safeParse({
      ...(isRegister ? { fullName } : {}),
      email,
      password,
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? "Check your credentials and try again.",
      );
      return;
    }

    setErrorMessage(null);
    showToast({
      title: isRegister ? "Registration UI validated" : "Sign-in UI validated",
      description:
        "Supabase Auth endpoints connect in a subsequent backend auth phase.",
      tone: "info",
    });
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xs sm:p-8">
      <div className="mb-6 space-y-2">
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EAF5FF] text-[#172B40]">
          <LockKeyhole className="size-5" aria-hidden="true" />
        </span>
        <h1 className="dd-text-page-heading text-foreground">
          {isRegister ? "Create your Dapper Drop account" : "Sign in to Dapper Drop"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {isRegister
            ? "Save deals, sync alert preferences, and track price drops across sessions."
            : "Access your saved drops, price-drop alerts, and wardrobe preferences."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {isRegister ? (
          <div className="space-y-1.5">
            <label
              htmlFor="auth-full-name"
              className="text-xs font-semibold text-foreground"
            >
              Full name
            </label>
            <Input
              id="auth-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Aarav Sharma"
              className="h-10 rounded-xl bg-[#F7FAFD]"
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="auth-email" className="text-xs font-semibold text-foreground">
            Email address
          </label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@domain.com"
            className="h-10 rounded-xl bg-[#F7FAFD]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="auth-password"
            className="text-xs font-semibold text-foreground"
          >
            Password
          </label>
          <Input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Minimum 8 characters"
            className="h-10 rounded-xl bg-[#F7FAFD]"
          />
        </div>

        {errorMessage ? (
          <p role="alert" className="text-xs font-medium text-[#B92D2D]">
            {errorMessage}
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="w-full rounded-xl bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
        >
          {isRegister ? "Create Account (UI Preview)" : "Sign In (UI Preview)"}
        </Button>
      </form>

      <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
        {isRegister ? (
          <span>
            Already registered?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#172B40] hover:underline"
            >
              Sign in
            </Link>
          </span>
        ) : (
          <span>
            New to Dapper Drop?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#172B40] hover:underline"
            >
              Create an account
            </Link>
          </span>
        )}
      </div>
    </div>
  );
}
