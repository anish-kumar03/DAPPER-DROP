import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must contain lowercase alphanumeric segments.",
  );

export const currencyCodeSchema = z.enum(["INR", "USD"]);

export const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const e164PhoneSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{6,14}$/,
    "Phone number must be in E.164 format (e.g. +919876543210).",
  );

export function isDisallowedSsrfHostname(rawHost: string): boolean {
  const host = rawHost
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  if (!host) {
    return true;
  }

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  // Block IPv6 loopback, link-local, unique-local, and mapped IPv4 addresses
  if (
    host === "::1" ||
    host === "::" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.includes("::ffff:")
  ) {
    return true;
  }

  // Block numeric/dotted-quad loopback, link-local (169.254/16), RFC1918, CGNAT
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  // Reject single-integer/hex/octal obfuscated IP hostnames
  if (/^(0x[0-9a-f]+|\d+|0[0-7]+)$/i.test(host)) {
    return true;
  }

  return false;
}

export const safeExternalUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((rawUrl) => {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (parsed.username !== "" || parsed.password !== "") {
      return false;
    }
    return !isDisallowedSsrfHostname(parsed.hostname);
  }, "Only public HTTP/HTTPS URLs without private hosts or embedded credentials are permitted.");
