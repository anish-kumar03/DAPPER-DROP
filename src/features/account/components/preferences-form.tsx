"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Department = "clothing" | "shoes" | "accessories" | "grooming";

const DEPARTMENTS: readonly { id: Department; label: string }[] = [
  { id: "clothing", label: "Clothing" },
  { id: "shoes", label: "Shoes & Footwear" },
  { id: "accessories", label: "Accessories" },
  { id: "grooming", label: "Grooming" },
];

interface PreferencesFormProps {
  initialCurrency: "INR" | "USD";
  initialDepartments: string[];
  initialSizes: Record<string, string>;
  initialMaxBudgetMinor: number | null;
}

export function PreferencesForm({
  initialCurrency,
  initialDepartments,
  initialSizes,
  initialMaxBudgetMinor,
}: PreferencesFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [currency, setCurrency] = useState<"INR" | "USD">(initialCurrency);
  const [departments, setDepartments] = useState<Department[]>(
    initialDepartments.filter(
      (d): d is Department =>
        d === "clothing" || d === "shoes" || d === "accessories" || d === "grooming",
    ),
  );
  const [shirtSize, setShirtSize] = useState(initialSizes.shirt ?? "");
  const [shoeSize, setShoeSize] = useState(initialSizes.shoe ?? "");
  const [waistSize, setWaistSize] = useState(initialSizes.waist ?? "");
  const [maxBudgetMajor, setMaxBudgetMajor] = useState(
    initialMaxBudgetMinor ? String(Math.round(initialMaxBudgetMinor / 100)) : "",
  );

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  function toggleDepartment(dept: Department) {
    setDepartments((prev) =>
      prev.includes(dept) ? prev.filter((item) => item !== dept) : [...prev, dept],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSavedNotice(null);

    const trimmedBudget = maxBudgetMajor.trim();
    const numericBudget = trimmedBudget ? Number(trimmedBudget) : null;
    if (
      numericBudget !== null &&
      (!Number.isFinite(numericBudget) || numericBudget <= 0)
    ) {
      setErrorMessage("Maximum budget must be a positive amount.");
      return;
    }

    const sizes: Record<string, string> = {};
    if (shirtSize.trim()) sizes.shirt = shirtSize.trim().slice(0, 24);
    if (shoeSize.trim()) sizes.shoe = shoeSize.trim().slice(0, 24);
    if (waistSize.trim()) sizes.waist = waistSize.trim().slice(0, 24);

    setSaving(true);
    try {
      const response = await fetch("/api/account/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredCurrency: currency,
          preferredDepartments: departments,
          preferredSizes: sizes,
          maxBudgetMinor: numericBudget ? Math.round(numericBudget * 100) : null,
        }),
      });
      const data = (await response.json()) as { ok?: boolean; message?: string };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? "Unable to save preferences.");
        return;
      }

      setSavedNotice("Preferences updated.");
      showToast({
        title: "Account preferences saved",
        description: "Deal currency, departments, and sizing preferences synced.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setErrorMessage("Network error while updating preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-2xl border border-border bg-white p-6"
      noValidate
    >
      <div>
        <h2 className="text-base font-bold text-foreground">Account Preferences</h2>
        <p className="text-xs text-muted-foreground">
          Customize your currency display, favourite men&apos;s departments, and
          personal sizes.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="pref-currency"
          className="text-xs font-semibold text-foreground"
        >
          Preferred currency
        </label>
        <select
          id="pref-currency"
          value={currency}
          onChange={(event) =>
            setCurrency(event.target.value === "USD" ? "USD" : "INR")
          }
          className="block h-10 w-full max-w-xs rounded-xl border border-border bg-[#F7FAFD] px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B9E]"
        >
          <option value="INR">INR (Indian Rupee)</option>
          <option value="USD">USD (US Dollar)</option>
        </select>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-foreground">
          Preferred departments
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {DEPARTMENTS.map((dept) => {
            const checked = departments.includes(dept.id);
            return (
              <label
                key={dept.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-[#F7FAFD] px-3.5 py-2.5 text-xs font-medium text-foreground"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDepartment(dept.id)}
                  className="size-4 accent-[#2C6B9E]"
                />
                <span>{dept.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="pref-shirt" className="text-xs font-semibold text-foreground">
            Shirt / Top size
          </label>
          <Input
            id="pref-shirt"
            value={shirtSize}
            onChange={(event) => setShirtSize(event.target.value)}
            placeholder="e.g. M / 40"
            className="h-10 rounded-xl bg-[#F7FAFD]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-waist" className="text-xs font-semibold text-foreground">
            Trouser / Waist size
          </label>
          <Input
            id="pref-waist"
            value={waistSize}
            onChange={(event) => setWaistSize(event.target.value)}
            placeholder="e.g. 32"
            className="h-10 rounded-xl bg-[#F7FAFD]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pref-shoe" className="text-xs font-semibold text-foreground">
            Footwear size
          </label>
          <Input
            id="pref-shoe"
            value={shoeSize}
            onChange={(event) => setShoeSize(event.target.value)}
            placeholder="e.g. UK 9"
            className="h-10 rounded-xl bg-[#F7FAFD]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="pref-budget" className="text-xs font-semibold text-foreground">
          Target deal ceiling ({currency})
        </label>
        <Input
          id="pref-budget"
          type="number"
          min={1}
          value={maxBudgetMajor}
          onChange={(event) => setMaxBudgetMajor(event.target.value)}
          placeholder="Optional max price e.g. 2500"
          className="h-10 max-w-xs rounded-xl bg-[#F7FAFD]"
        />
      </div>

      {errorMessage ? (
        <p role="alert" className="text-xs font-medium text-[#B92D2D]">
          {errorMessage}
        </p>
      ) : null}

      {savedNotice ? (
        <p
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16865B]"
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          <span>{savedNotice}</span>
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={saving}
        className="bg-[#8FC9F4] font-semibold text-[#172B40] hover:bg-[#66B3ED]"
      >
        {saving ? "Saving Preferences..." : "Save Preferences"}
      </Button>
    </form>
  );
}
