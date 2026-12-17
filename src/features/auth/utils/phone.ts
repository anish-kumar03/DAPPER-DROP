const INDIAN_MOBILE_E164_REGEX = /^\+91[6-9]\d{9}$/;

/**
 * Normalizes common Indian mobile inputs (10-digit, 0-prefixed, 91-prefixed,
 * or spaced +91 formats) into strict E.164 (`+91XXXXXXXXXX`).
 * Returns `null` if the input is not a valid Indian mobile number.
 */
export function normalizeIndianPhoneToE164(rawPhone: string): string | null {
  const compact = rawPhone.replace(/[\s().-]+/g, "").trim();
  if (!compact) {
    return null;
  }

  let candidate = compact;
  if (candidate.startsWith("+91")) {
    candidate = candidate;
  } else if (candidate.startsWith("91") && candidate.length === 12) {
    candidate = `+${candidate}`;
  } else if (candidate.startsWith("0") && candidate.length === 11) {
    candidate = `+91${candidate.slice(1)}`;
  } else if (/^\d{10}$/.test(candidate)) {
    candidate = `+91${candidate}`;
  }

  return INDIAN_MOBILE_E164_REGEX.test(candidate) ? candidate : null;
}

/**
 * Formats an E.164 Indian number (`+919876543210`) for readable UI display.
 */
export function formatIndianPhoneDisplay(e164: string): string {
  const normalized = normalizeIndianPhoneToE164(e164);
  if (!normalized) {
    return e164;
  }
  const national = normalized.slice(3);
  return `+91 ${national.slice(0, 5)} ${national.slice(5)}`;
}

/**
 * Masks an E.164 mobile number for safe logging and public OTP confirmation screens.
 */
export function maskPhoneE164(e164: string): string {
  const normalized = normalizeIndianPhoneToE164(e164);
  if (!normalized) {
    return "+91 ******";
  }
  return `+91 ******${normalized.slice(-4)}`;
}

/**
 * Masks an email address for safe logging without disclosing PII.
 */
export function maskEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const [localPart = "", domain = ""] = normalized.split("@");
  if (!localPart || !domain) {
    return "***";
  }
  const prefix = localPart.slice(0, Math.min(2, localPart.length));
  return `${prefix}***@${domain}`;
}
