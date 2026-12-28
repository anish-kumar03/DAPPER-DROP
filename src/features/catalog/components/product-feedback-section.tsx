"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ExternalLink, MessageSquarePlus, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import type {
  DiscoveryExternalReviewItem,
  DiscoveryUserFeedbackItem,
} from "@/repositories/discovery.repository";

interface ProductFeedbackSectionProps {
  productId: string;
  productSlug: string;
  isFixture: boolean;
  externalReviews: readonly DiscoveryExternalReviewItem[];
  initialFeedback: readonly DiscoveryUserFeedbackItem[];
}

const FIT_LABELS: Record<string, string> = {
  RUNS_SMALL: "Runs Small",
  TRUE_TO_SIZE: "True to Size",
  RUNS_LARGE: "Runs Large",
  NOT_APPLICABLE: "General Note",
};

export function ProductFeedbackSection({
  productId,
  productSlug,
  isFixture,
  externalReviews,
  initialFeedback,
}: ProductFeedbackSectionProps) {
  const { showToast } = useToast();
  const [feedbackList, setFeedbackList] =
    useState<readonly DiscoveryUserFeedbackItem[]>(initialFeedback);
  const [fitFeedback, setFitFeedback] = useState("TRUE_TO_SIZE");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isFixture) {
      showToast({
        title: "Database feedback unavailable in preview mode",
        description: "Connect Supabase to submit persistent community fit notes.",
        tone: "info",
      });
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    setNeedsSignIn(false);

    try {
      const res = await fetch("/api/catalog/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          fitFeedback,
          comment: comment.trim(),
        }),
      });

      if (res.status === 401) {
        setNeedsSignIn(true);
        setErrorMessage(
          "Sign in with your Dapper Drop account to submit product feedback.",
        );
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        item?: DiscoveryUserFeedbackItem;
        message?: string;
      };

      if (!res.ok || !data.item) {
        setErrorMessage(data.message ?? "Could not save your feedback.");
        return;
      }

      const saved = data.item;
      setFeedbackList((prev) => [saved, ...prev.filter((row) => row.id !== saved.id)]);
      setComment("");
      showToast({
        title: "Feedback published",
        description: "Your Dapper Drop community fit note is now saved.",
        tone: "success",
      });
    } catch {
      setErrorMessage("Network error while saving feedback.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="ratings-reviews-heading"
      className="grid gap-6 lg:grid-cols-2"
    >
      {/* Authorized External Reviews (strictly separated from seller ratings & DD user notes) */}
      <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-[#16865B]" aria-hidden="true" />
            <h2
              id="ratings-reviews-heading"
              className="text-base font-semibold text-foreground"
            >
              Authorized Partner Reviews
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Only reviews sourced through authorized partner feeds or attributed
            publications appear here—strictly separated from retailer seller ratings.
          </p>
        </div>

        {externalReviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-4 text-xs text-muted-foreground">
            No authorized external review excerpts have been supplied by connected
            partner feeds for this item yet.
          </div>
        ) : (
          <ul className="space-y-3">
            {externalReviews.map((review) => (
              <li
                key={review.id}
                className="space-y-1.5 rounded-xl border border-border bg-background p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {review.sourceName}
                    {review.authorLabel ? ` • ${review.authorLabel}` : ""}
                  </span>
                  {review.rating !== null ? (
                    <span className="rounded-full bg-[#EAF5FF] px-2 py-0.5 font-semibold text-[#172B40]">
                      {review.rating.toFixed(1)} / 5
                    </span>
                  ) : null}
                </div>
                <p className="leading-relaxed text-foreground">{review.summary}</p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  {review.verifiedPurchase ? <span>Verified buyer record</span> : null}
                  {review.sourceUrl ? (
                    <a
                      href={review.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#172B40] underline underline-offset-2"
                    >
                      View source <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Dapper Drop Community Feedback */}
      <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="size-4 text-[#172B40]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-foreground">
              Dapper Drop Community Fit & Notes
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">
            First-party notes submitted directly by signed-in Dapper Drop members.
          </p>
        </div>

        {feedbackList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-4 text-xs text-muted-foreground">
            No Dapper Drop community notes submitted yet for this product.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {feedbackList.map((entry) => (
              <li
                key={entry.id}
                className="space-y-1 rounded-xl border border-border bg-background p-3.5 text-xs"
              >
                <span className="inline-flex rounded-full border border-[#8FC9F4]/60 bg-[#EAF5FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#172B40]">
                  {FIT_LABELS[entry.fitFeedback] ?? entry.fitFeedback}
                </span>
                <p className="leading-relaxed text-foreground">{entry.comment}</p>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-3 border-t border-border/70 pt-4"
        >
          <div className="space-y-1">
            <label
              htmlFor="dd-fit-feedback"
              className="block text-xs font-semibold text-foreground"
            >
              Sizing / Fit Impression
            </label>
            <select
              id="dd-fit-feedback"
              value={fitFeedback}
              onChange={(e) => setFitFeedback(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-white px-3 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <option value="TRUE_TO_SIZE">True to Size</option>
              <option value="RUNS_SMALL">Runs Small</option>
              <option value="RUNS_LARGE">Runs Large</option>
              <option value="NOT_APPLICABLE">General Note</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="dd-feedback-comment"
              className="block text-xs font-semibold text-foreground"
            >
              Your Note (4–800 characters)
            </label>
            <textarea
              id="dd-feedback-comment"
              required
              minLength={4}
              maxLength={800}
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share objective fit, fabric weight, or value observations..."
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          {errorMessage ? (
            <div className="rounded-lg border border-[#E65C5C]/40 bg-[#FDEEEE] px-3 py-2 text-xs text-[#B92D2D]">
              <p>{errorMessage}</p>
              {needsSignIn ? (
                <Link
                  href={`/login?next=${encodeURIComponent(`/product/${productSlug}`)}`}
                  className="mt-1 inline-block font-semibold underline"
                >
                  Sign in to post feedback
                </Link>
              ) : null}
            </div>
          ) : null}

          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Community Note"}
          </Button>
        </form>
      </div>
    </section>
  );
}
