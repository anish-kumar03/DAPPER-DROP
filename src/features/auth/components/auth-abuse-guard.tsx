"use client";

import { useEffect, useId, useRef, useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";

declare global {
  interface Window {
    turnstile?: {
      render(
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark";
        },
      ): string;
      reset(widgetId?: string): void;
      remove(widgetId?: string): void;
    };
  }
}

export interface AbuseVerificationProof {
  captchaToken?: string;
  challengeToken?: string;
}

interface AuthAbuseGuardProps {
  resetNonce: number;
  onProofChange: (proof: AbuseVerificationProof | null) => void;
}

interface ChallengeState {
  nonce: number;
  mode: "turnstile" | "hmac-challenge" | "error";
  siteKey: string | null;
  challengeToken: string | null;
}

async function fetchChallengeFromServer(): Promise<{
  mode: "turnstile" | "hmac-challenge" | "error";
  siteKey: string | null;
  challengeToken: string | null;
}> {
  try {
    const response = await fetch("/api/auth/challenge", { cache: "no-store" });
    if (!response.ok) {
      return { mode: "error", siteKey: null, challengeToken: null };
    }

    const data = (await response.json()) as {
      mode?: string;
      siteKey?: string | null;
      challengeToken?: string;
    };

    if (data.mode === "turnstile" && data.siteKey) {
      return { mode: "turnstile", siteKey: data.siteKey, challengeToken: null };
    }

    if (data.mode === "hmac-challenge" && data.challengeToken) {
      return {
        mode: "hmac-challenge",
        siteKey: null,
        challengeToken: data.challengeToken,
      };
    }

    return { mode: "error", siteKey: null, challengeToken: null };
  } catch {
    return { mode: "error", siteKey: null, challengeToken: null };
  }
}

export function AuthAbuseGuard({ resetNonce, onProofChange }: AuthAbuseGuardProps) {
  const checkboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onProofChangeRef = useRef(onProofChange);

  const [manualRetryCount, setManualRetryCount] = useState(0);
  const effectiveNonce = resetNonce + manualRetryCount;

  const [challengeState, setChallengeState] = useState<ChallengeState | null>(null);
  const [checkedForNonce, setCheckedForNonce] = useState<number | null>(null);

  useEffect(() => {
    onProofChangeRef.current = onProofChange;
  }, [onProofChange]);

  useEffect(() => {
    let cancelled = false;
    onProofChangeRef.current(null);

    void fetchChallengeFromServer().then((result) => {
      if (cancelled) {
        return;
      }
      setChallengeState({
        nonce: effectiveNonce,
        ...result,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [effectiveNonce]);

  const activeState =
    challengeState && challengeState.nonce === effectiveNonce ? challengeState : null;
  const mode = activeState ? activeState.mode : "loading";
  const siteKey = activeState?.siteKey ?? null;
  const challengeToken = activeState?.challengeToken ?? null;
  const isChecked = checkedForNonce === effectiveNonce;

  useEffect(() => {
    if (mode !== "turnstile" || !siteKey || !containerRef.current) {
      return;
    }

    const renderWidget = () => {
      if (!containerRef.current || !window.turnstile) {
        return;
      }
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        callback: (token) => {
          onProofChangeRef.current({ captchaToken: token });
        },
        "expired-callback": () => {
          onProofChangeRef.current(null);
        },
        "error-callback": () => {
          onProofChangeRef.current(null);
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-dd-turnstile="1"]',
    );
    if (existingScript) {
      existingScript.addEventListener("load", renderWidget, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.ddTurnstile = "1";
    script.addEventListener("load", renderWidget, { once: true });
    document.head.appendChild(script);
  }, [mode, siteKey]);

  if (mode === "loading") {
    return (
      <div className="rounded-xl border border-border bg-[#F7FAFD] px-3.5 py-3 text-xs text-muted-foreground">
        Preparing verification guard...
      </div>
    );
  }

  if (mode === "error") {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E65C5C]/30 bg-[#FDEEEE] px-3.5 py-3 text-xs text-[#B92D2D]">
        <span>Security check unavailable. Retry to request an OTP.</span>
        <button
          type="button"
          onClick={() => setManualRetryCount((c) => c + 1)}
          className="inline-flex items-center gap-1 font-semibold underline"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (mode === "turnstile") {
    return (
      <div className="space-y-1.5">
        <div ref={containerRef} className="min-h-16" />
        <p className="text-[11px] text-muted-foreground">
          Protected by Cloudflare Turnstile anti-abuse verification.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-[#F7FAFD] px-3.5 py-3">
      <div className="flex items-start gap-2.5">
        <input
          id={checkboxId}
          type="checkbox"
          checked={isChecked}
          onChange={(event) => {
            const nextChecked = event.target.checked;
            setCheckedForNonce(nextChecked ? effectiveNonce : null);
            onProofChangeRef.current(
              nextChecked && challengeToken ? { challengeToken } : null,
            );
          }}
          className="mt-0.5 size-4 rounded border-border accent-[#2C6B9E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B9E]"
        />
        <label htmlFor={checkboxId} className="flex-1 cursor-pointer space-y-0.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <ShieldCheck className="size-3.5 text-[#16865B]" aria-hidden="true" />
            Confirm you are requesting this OTP directly
          </span>
          <span className="block text-[11px] text-muted-foreground">
            Signed single-use anti-abuse token active (Turnstile connects when DNS site
            key is set).
          </span>
        </label>
      </div>
    </div>
  );
}
