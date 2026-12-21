"use client";

import { useState, type FormEvent } from "react";
import { MailCheck } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { emailSchema } from "@/lib/validation/common.schema";

interface NewsletterSectionProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}

export function NewsletterSection({
  eyebrow,
  title,
  subtitle,
}: NewsletterSectionProps) {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }

    setError(null);
    setSubmittedEmail(parsed.data);
    setEmail("");
    showToast({
      title: "Newsletter preview captured",
      description: `Validated ${parsed.data}. Email delivery connects in a later phase.`,
      tone: "success",
    });
  }

  return (
    <section
      id="newsletter"
      aria-labelledby="newsletter-heading"
      className="rounded-2xl border border-border bg-gradient-to-br from-[#EAF5FF] via-white to-[#F7FAFD] p-6 sm:p-10"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
        <div className="space-y-2 lg:col-span-6">
          {eyebrow ? (
            <p className="dd-text-caption font-semibold tracking-wider text-[#4E6075] uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h2 id="newsletter-heading" className="dd-text-page-heading text-foreground">
            {title}
          </h2>
          {subtitle ? (
            <p className="dd-text-body max-w-xl text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>

        <div className="lg:col-span-6">
          <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                type="email"
                name="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@domain.com"
                aria-label="Email address for deal alerts"
                aria-invalid={Boolean(error)}
                className="h-11 flex-1 rounded-xl border-border bg-white px-4 text-sm"
              />
              <Button
                type="submit"
                size="lg"
                className="h-11 rounded-xl bg-[#8FC9F4] px-6 font-semibold text-[#172B40] hover:bg-[#66B3ED]"
              >
                Notify Me
              </Button>
            </div>
            {error ? (
              <p role="alert" className="text-xs font-medium text-[#B92D2D]">
                {error}
              </p>
            ) : submittedEmail ? (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16865B]">
                <MailCheck className="size-4" aria-hidden="true" />
                <span>
                  UI preview validated for {submittedEmail}. Live alert delivery
                  connects in Phase 08.
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Client-side Zod validation preview • Zero spam, unsubscribe anytime.
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
