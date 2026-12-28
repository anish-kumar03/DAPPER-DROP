"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Megaphone, Receipt, Save, ShieldAlert } from "lucide-react";
import { useToast } from "@/components/common/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  extractErrorMessage,
  formatAdminTimestamp,
} from "@/features/admin/utils/formatters";
import type {
  AdSlotRow,
  AffiliateConversionRow,
  MonetizationSettingsRow,
} from "@/repositories/monetization.repository";
import type { MarketplaceRow } from "@/repositories/marketplace.repository";
import type { CurrencyCode } from "@/types/domain";
import { formatMinorUnits } from "@/utils/format";

function normalizeCurrencyCode(raw: string): CurrencyCode {
  return raw.toUpperCase() === "USD" ? "USD" : "INR";
}

interface MonetizationManagerProps {
  initialSettings: MonetizationSettingsRow | null;
  initialSlots: AdSlotRow[];
  initialConversions: AffiliateConversionRow[];
  marketplaces: MarketplaceRow[];
  envPublisherIdConfigured: boolean;
}

export function MonetizationManager({
  initialSettings,
  initialSlots,
  initialConversions,
  marketplaces,
  envPublisherIdConfigured,
}: MonetizationManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Global AdSense & Sponsored settings
  const [adsenseEnabled, setAdsenseEnabled] = useState(
    initialSettings?.adsense_enabled ?? false,
  );
  const [publisherId, setPublisherId] = useState(
    initialSettings?.adsense_publisher_id ?? "",
  );
  const [adsTxtLine, setAdsTxtLine] = useState(
    initialSettings?.ads_txt_publisher_line ?? "",
  );
  const [sponsoredEnabled, setSponsoredEnabled] = useState(
    initialSettings?.sponsored_placements_enabled ?? true,
  );
  const [defaultDisclosure, setDefaultDisclosure] = useState(
    initialSettings?.default_affiliate_disclosure ??
      "Dapper Drop participates in approved retailer affiliate programs and may earn a qualifying commission when you complete a purchase via partner links, at zero extra cost to you.",
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Per-slot quick editor
  const [slots, setSlots] = useState<AdSlotRow[]>(initialSlots);
  const [savingSlotId, setSavingSlotId] = useState<string | null>(null);

  // Partner order conversion reconciliation form
  const [marketplaceId, setMarketplaceId] = useState(marketplaces[0]?.id ?? "");
  const [externalOrderRef, setExternalOrderRef] = useState("");
  const [externalProductId, setExternalProductId] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [conversionStatus, setConversionStatus] = useState<
    "TENTATIVE" | "APPROVED" | "DISAPPROVED" | "CANCELLED"
  >("APPROVED");
  const [orderAmountInr, setOrderAmountInr] = useState("");
  const [commissionInr, setCommissionInr] = useState("");
  const [reconciliationNotes, setReconciliationNotes] = useState("");
  const [savingConversion, setSavingConversion] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSavingSettings(true);

    try {
      const response = await fetch("/api/admin/monetization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_SETTINGS",
          settings: {
            adsenseEnabled,
            adsensePublisherId: publisherId.trim() || null,
            adsTxtPublisherLine: adsTxtLine.trim() || null,
            sponsoredPlacementsEnabled: sponsoredEnabled,
            defaultAffiliateDisclosure: defaultDisclosure.trim(),
          },
        }),
      });

      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          extractErrorMessage(payload, "Failed to update AdSense settings."),
        );
        return;
      }

      showToast({
        tone: "success",
        title: "Monetization settings updated",
        description: adsenseEnabled
          ? "AdSense slots enabled strictly for consented visitors on approved surfaces."
          : "AdSense remains disabled globally.",
      });
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving monetization settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveSlot(slot: AdSlotRow) {
    setErrorMessage(null);
    setSavingSlotId(slot.id);

    try {
      const response = await fetch("/api/admin/monetization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_AD_SLOT",
          slot: {
            id: slot.id,
            slotKey: slot.slot_key,
            name: slot.name,
            placementSurface: slot.placement_surface,
            adsenseSlotId: slot.adsense_slot_id?.trim() || null,
            adFormat: slot.ad_format,
            isEnabled: slot.is_enabled,
            minHeightPx: slot.min_height_px,
          },
        }),
      });

      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(extractErrorMessage(payload, "Failed to save ad slot."));
        return;
      }

      showToast({
        tone: "success",
        title: "Ad slot saved",
        description: `${slot.name} (${slot.placement_surface})`,
      });
      router.refresh();
    } catch {
      setErrorMessage("Network error while saving ad slot.");
    } finally {
      setSavingSlotId(null);
    }
  }

  async function handleReconcileConversion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSavingConversion(true);

    const parsedOrder = Number(orderAmountInr);
    const parsedCommission = Number(commissionInr);

    try {
      const response = await fetch("/api/admin/monetization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          marketplaceId,
          externalOrderRef: externalOrderRef.trim(),
          externalProductId: externalProductId.trim() || null,
          utmCampaign: utmCampaign.trim() || null,
          conversionStatus,
          orderAmountMinor:
            orderAmountInr.trim() && Number.isFinite(parsedOrder)
              ? Math.round(parsedOrder * 100)
              : null,
          commissionMinor:
            commissionInr.trim() && Number.isFinite(parsedCommission)
              ? Math.round(parsedCommission * 100)
              : null,
          currency: "INR",
          reconciliationNotes: reconciliationNotes.trim() || null,
        }),
      });

      const payload: unknown = await response.json();
      if (!response.ok) {
        setErrorMessage(
          extractErrorMessage(payload, "Failed to record reconciled partner order."),
        );
        return;
      }

      setExternalOrderRef("");
      setExternalProductId("");
      setUtmCampaign("");
      setOrderAmountInr("");
      setCommissionInr("");
      setReconciliationNotes("");

      showToast({
        tone: "success",
        title: "Partner conversion reconciled",
        description: "Recorded in the affiliate conversion ledger.",
      });
      router.refresh();
    } catch {
      setErrorMessage("Network error while reconciling partner conversion.");
    } finally {
      setSavingConversion(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="dd-text-page-heading text-foreground">
              Monetization, AdSense &amp; Reconciliation
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Configure AdSense publisher approval status, approved placement slots,
              sponsored disclosure rules, and verified partner conversion reports.
            </p>
          </div>
          <Badge variant={adsenseEnabled ? "default" : "outline"}>
            {adsenseEnabled ? "AdSense Enabled" : "AdSense Disabled"}
          </Badge>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 p-3.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Ad Placement Guardrails:</strong> Ad slots render exclusively on
            Homepage inline, Category inline, and Editorial Guide inline surfaces AFTER
            AdSense approval, Publisher ID + Slot ID configuration, AND explicit user
            advertising consent. Ads are structurally blocked on authentication screens,
            Admin routes, Account routes, redirects, and modals.
          </p>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-[#F7FAFD] p-3.5 text-xs">
              <input
                type="checkbox"
                checked={adsenseEnabled}
                onChange={(e) => setAdsenseEnabled(e.target.checked)}
                className="mt-0.5 size-4 accent-[#172B40]"
              />
              <div>
                <span className="block font-semibold text-foreground">
                  Enable Google AdSense Slots (Requires AdSense Approval &amp; Opt-In)
                </span>
                <span className="text-muted-foreground">
                  Environment Publisher ID{" "}
                  {envPublisherIdConfigured ? "detected" : "not configured"}.
                </span>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-[#F7FAFD] p-3.5 text-xs">
              <input
                type="checkbox"
                checked={sponsoredEnabled}
                onChange={(e) => setSponsoredEnabled(e.target.checked)}
                className="mt-0.5 size-4 accent-[#172B40]"
              />
              <div>
                <span className="block font-semibold text-foreground">
                  Allow Sponsored Collections, Banners &amp; Editorial Partnerships
                </span>
                <span className="text-muted-foreground">
                  Displays explicit Sponsored badges separate from organic deals.
                </span>
              </div>
            </label>

            <div className="space-y-1">
              <label htmlFor="mon-pub-id" className="text-xs font-semibold">
                AdSense Publisher ID (`ca-pub-...`)
              </label>
              <Input
                id="mon-pub-id"
                value={publisherId}
                onChange={(e) => setPublisherId(e.target.value)}
                placeholder="ca-pub-1234567890123456"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mon-adstxt" className="text-xs font-semibold">
                `ads.txt` Reference Line (optional)
              </label>
              <Input
                id="mon-adstxt"
                value={adsTxtLine}
                onChange={(e) => setAdsTxtLine(e.target.value)}
                placeholder="google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <label htmlFor="mon-disclosure" className="text-xs font-semibold">
                Default Platform Affiliate Disclosure *
              </label>
              <textarea
                id="mon-disclosure"
                rows={2}
                required
                value={defaultDisclosure}
                onChange={(e) => setDefaultDisclosure(e.target.value)}
                className="w-full rounded-lg border border-input bg-white px-3 py-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={savingSettings}
            className="bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
          >
            <Save className="size-4" aria-hidden="true" />
            {savingSettings ? "Saving..." : "Save Monetization Settings"}
          </Button>
        </form>
      </div>

      {/* Approved AdSense Slots */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div className="flex items-center gap-2">
          <Megaphone className="size-4 text-[#2C6B9E]" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">
            Approved Ad Placement Slots ({slots.length})
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-[#F7FAFD] p-4 text-xs"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">{slot.name}</span>
                  <Badge variant="outline">{slot.placement_surface}</Badge>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    AdSense Slot ID (numeric)
                  </label>
                  <Input
                    value={slot.adsense_slot_id ?? ""}
                    onChange={(e) =>
                      setSlots((prev) =>
                        prev.map((s) =>
                          s.id === slot.id
                            ? { ...s, adsense_slot_id: e.target.value }
                            : s,
                        ),
                      )
                    }
                    placeholder="e.g. 9876543210"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">
                      Format
                    </label>
                    <select
                      value={slot.ad_format}
                      onChange={(e) =>
                        setSlots((prev) =>
                          prev.map((s) =>
                            s.id === slot.id ? { ...s, ad_format: e.target.value } : s,
                          ),
                        )
                      }
                      className="h-8 w-full rounded-lg border border-input bg-white px-2 text-xs"
                    >
                      <option value="auto">auto</option>
                      <option value="horizontal">horizontal</option>
                      <option value="rectangle">rectangle</option>
                      <option value="fluid">fluid</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">
                      Min Height (px)
                    </label>
                    <Input
                      type="number"
                      min={50}
                      max={600}
                      value={slot.min_height_px}
                      onChange={(e) =>
                        setSlots((prev) =>
                          prev.map((s) =>
                            s.id === slot.id
                              ? {
                                  ...s,
                                  min_height_px: Number(e.target.value) || 100,
                                }
                              : s,
                          ),
                        )
                      }
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    checked={slot.is_enabled}
                    onChange={(e) =>
                      setSlots((prev) =>
                        prev.map((s) =>
                          s.id === slot.id ? { ...s, is_enabled: e.target.checked } : s,
                        ),
                      )
                    }
                    className="size-4 accent-[#172B40]"
                  />
                  <span className="font-medium text-foreground">Enable Slot</span>
                </label>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={savingSlotId === slot.id}
                onClick={() => void handleSaveSlot(slot)}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {savingSlotId === slot.id ? "Saving..." : "Update Slot"}
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Affiliate Order & Commission Reconciliation */}
      <section className="space-y-4 rounded-2xl border border-border bg-white p-6">
        <div className="flex items-center gap-2">
          <Receipt className="size-4 text-[#16865B]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-foreground">
              Affiliate Order Report Reconciliation
            </h2>
            <p className="text-xs text-muted-foreground">
              Record official partner order/conversion entries supplied by marketplace
              reporting APIs or exports. Outbound clicks alone never generate conversion
              records.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleReconcileConversion}
          className="grid gap-3 rounded-xl border border-border bg-[#F7FAFD] p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="space-y-1">
            <label htmlFor="conv-mkt" className="text-xs font-semibold">
              Marketplace *
            </label>
            <select
              id="conv-mkt"
              required
              value={marketplaceId}
              onChange={(e) => setMarketplaceId(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-white px-2 text-xs"
            >
              {marketplaces.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-order" className="text-xs font-semibold">
              Partner Order Reference *
            </label>
            <Input
              id="conv-order"
              required
              value={externalOrderRef}
              onChange={(e) => setExternalOrderRef(e.target.value)}
              placeholder="OD4209876543"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-prod" className="text-xs font-semibold">
              External Product ID
            </label>
            <Input
              id="conv-prod"
              value={externalProductId}
              onChange={(e) => setExternalProductId(e.target.value)}
              placeholder="SHIRT-FK-101"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-status" className="text-xs font-semibold">
              Report Status
            </label>
            <select
              id="conv-status"
              value={conversionStatus}
              onChange={(e) =>
                setConversionStatus(
                  e.target.value as
                    "TENTATIVE" | "APPROVED" | "DISAPPROVED" | "CANCELLED",
                )
              }
              className="h-9 w-full rounded-lg border border-input bg-white px-2 text-xs"
            >
              <option value="APPROVED">APPROVED</option>
              <option value="TENTATIVE">TENTATIVE</option>
              <option value="DISAPPROVED">DISAPPROVED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-amount" className="text-xs font-semibold">
              Order Amount (INR)
            </label>
            <Input
              id="conv-amount"
              type="number"
              step="0.01"
              min="0"
              value={orderAmountInr}
              onChange={(e) => setOrderAmountInr(e.target.value)}
              placeholder="1499.00"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-comm" className="text-xs font-semibold">
              Commission (INR)
            </label>
            <Input
              id="conv-comm"
              type="number"
              step="0.01"
              min="0"
              value={commissionInr}
              onChange={(e) => setCommissionInr(e.target.value)}
              placeholder="89.94"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="conv-camp" className="text-xs font-semibold">
              UTM Campaign
            </label>
            <Input
              id="conv-camp"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value)}
              placeholder="winter-shirts-2026"
            />
          </div>

          <div className="flex items-end">
            <Button
              type="submit"
              disabled={savingConversion || !marketplaceId}
              className="w-full bg-[#8FC9F4] text-[#172B40] hover:bg-[#66B3ED]"
            >
              {savingConversion ? "Saving..." : "Record Reconciled Entry"}
            </Button>
          </div>
        </form>

        {initialConversions.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            No partner order conversion reports reconciled yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Order Ref</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Campaign</th>
                  <th className="py-2 pr-3 font-semibold">Order Amount</th>
                  <th className="py-2 pr-3 font-semibold">Commission</th>
                  <th className="py-2 font-semibold">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {initialConversions.map((conv) => (
                  <tr key={conv.id}>
                    <td className="py-2 pr-3 font-mono font-semibold text-foreground">
                      {conv.external_order_ref}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant="outline">{conv.conversion_status}</Badge>
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {conv.utm_campaign ?? "—"}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {conv.order_amount_minor !== null
                        ? formatMinorUnits(
                            conv.order_amount_minor,
                            normalizeCurrencyCode(conv.currency),
                          )
                        : "—"}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[#16865B]">
                      {conv.commission_minor !== null
                        ? formatMinorUnits(
                            conv.commission_minor,
                            normalizeCurrencyCode(conv.currency),
                          )
                        : "—"}
                    </td>
                    <td className="py-2 text-muted-foreground">
                      {formatAdminTimestamp(conv.reported_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
