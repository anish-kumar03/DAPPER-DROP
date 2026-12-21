# Passwordless Authentication, SMTP, SMS & Indian DLT Architecture

Dapper Drop (`https://dapperdrop.online`) implements passwordless authentication exclusively through **Supabase Auth** (`@supabase/ssr` + Next.js 16 `src/proxy.ts`).

---

## 1. Authentication Flows

| Channel      | Endpoints                                               | Token Lifetime & Cooldown                      | Sync Target       |
| ------------ | ------------------------------------------------------- | ---------------------------------------------- | ----------------- |
| Email OTP    | `/login`, `/register`, `/verify-otp`, `/auth/callback`  | 6-digit code (`otp_expiry: 600s`), 60s resend  | `public.profiles` |
| Mobile (+91) | `/login`, `/register`, `/verify-otp`                    | 6-digit SMS OTP (`+91[6-9]\d{9}`), 60s resend  | `public.profiles` |
| Account Link | `/account/security` (`POST /api/auth/otp/send`, `link`) | 6-digit `email_change` / `phone_change` OTP    | `public.profiles` |
| Sign-Out     | `POST /api/auth/logout`                                 | Global `signOut` + `Max-Age=0` cookie clearing | N/A               |

### Duplicate Identity Guard

- `supabase/config.jsonc` sets `"enable_manual_linking": false` so separate accounts cannot be merged silently without explicit verified linking.
- `public.profiles` enforces case-insensitive uniqueness (`profiles_email_lower_unique_idx`) and E.164 mobile uniqueness (`profiles_phone_e164_unique_idx`).
- `handle_new_user()` and `handle_user_identity_updated()` triggers normalize GoTrue identities and sync `email`, `phone_e164`, `email_verified_at`, `phone_verified_at`, and `last_sign_in_at` automatically.

---

## 2. Custom Transactional SMTP Configuration

> **Important Deliverability Rule:** Never reuse an interactive corporate/business mailbox (such as personal Gmail/Google Workspace or general support mailboxes) for automated authentication OTP bursts.

### Recommended Production SMTP Setup

1. **Dedicated Sending Domain / Subdomain**: Configure a dedicated transactional subdomain such as `auth.mail.dapperdrop.online` with an automated provider (e.g., Amazon SES, Postmark, or Resend SMTP).
2. **DNS Authentication**:
   - **SPF**: Authorize only the transactional provider's IP/include records.
   - **DKIM**: Sign outbound auth messages with provider-issued 2048-bit RSA keys.
   - **DMARC**: Start with `p=quarantine`, graduating to `p=reject` with RUA reporting.
3. **Supabase Auth Custom SMTP**:
   - Configure **Sender Email** (`no-reply@auth.mail.dapperdrop.online` or `no-reply@dapperdrop.online`), **Sender Name** (`Dapper Drop`), **Host**, **Port** (`587` STARTTLS or `465` TLS), **Username**, and **Password** inside Supabase Dashboard Auth SMTP settings (or `auth.email.smtp` with `env(...)` references — never commit SMTP passwords to Git).
   - Enable custom email templates in `supabase/templates/` (`confirmation.html`, `magic_link.html`, `email_change.html`), which provide both the 6-digit `{{ .Token }}` OTP and `/auth/callback?token_hash={{ .TokenHash }}&type=...`.
4. **Local Development**: `supabase start` routes auth emails locally to **Mailpit** (`http://127.0.0.1:54324`), tested end-to-end by `npm run test:db`.

---

## 3. Indian `+91` Mobile Authentication, SMS Providers & TRAI DLT

### E.164 Number Normalization

- User input (`9876543210`, `09876543210`, `919876543210`, `+91 98765 43210`) is validated and normalized by [`normalizeIndianPhoneToE164`](../../src/features/auth/utils/phone.ts) to strict `^\+91[6-9]\d{9}$`.
- PostgreSQL `public.normalize_phone_e164(text)` ensures Supabase GoTrue phone records sync cleanly into `public.profiles.phone_e164`.

### SMS Provider Verification (Server-Side Only)

- Configure the production SMS provider (Twilio Verify, MSG91 via Auth Hook/webhook or Twilio/Vonage/MessageBird native integration) inside Supabase Auth settings.
- Store `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_API_SECRET`, and `SMS_SENDER_ID` strictly in server environment variables or Supabase Vault / Dashboard Secrets — **never** in client bundles or committed config files.
- Local and automated test environments use `supabase/config.jsonc` `auth.sms.test_otp` mappings (`919876543210` -> `123456`) so SMS verification runs without live carrier dispatch.

### Indian TRAI DLT Registration Checklist (Mandatory for `+91` Delivery)

1. **Principal Entity (PE) Registration**: Register Dapper Drop's legal business entity (PAN, GST/incorporation certificate, KYC) on an Indian telecom DLT portal (Jio TrueConnect, Airtel DLT, Vodafone Idea VILPower, or BSNL DLT) to obtain the unique **PE ID**.
2. **Sender ID (Header) Approval**: Register a 6-character alphabetic **Transactional / Service Implicit Header** (for example `DAPPER`) matching `SMS_SENDER_ID`.
3. **Content Template Registration**:
   - Register the exact OTP message template as **Service Implicit**:
     `Dapper Drop verification code: {#var#}. Valid for 10 minutes.`
   - Ensure the GoTrue template in `supabase/config.jsonc` (`Dapper Drop verification code: {{ .Code }}. Valid for 10 minutes.`) renders character-for-character with the approved DLT template.
4. **Telemarketer Chain Binding & PE-TM Mapping**: Bind the PE ID, Header ID, Template ID, and chosen SMS aggregator's Telemarketer ID chain on the DLT portal before switching `SMS_PROVIDER` out of local test mode.

---

## 4. Abuse Protection, Rate Limiting & Session Security

- **CAPTCHA / Challenge Protection (`src/services/captcha.service.ts`)**:
  - When `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set, `POST /api/auth/otp/send` requires and verifies Cloudflare Turnstile siteverify fail-closed (and passes `captchaToken` to Supabase Auth).
  - When Turnstile keys are unconfigured (local dev/CI), `GET /api/auth/challenge` issues an interactive single-use HMAC-SHA256 challenge bound to IP and User-Agent.
- **Rate Limits (`src/services/auth-rate-limit.service.ts`)**:
  - 60-second resend cooldown per target email/phone.
  - Max 5 OTP sends per target / 15 per IP per 15-minute window.
  - Max 6 verification attempts per target / 20 per IP per 15-minute window (`HTTP 429` with `Retry-After`).
- **Session Cookies & Proxy Refresh (`src/lib/auth/cookies.ts`, `src/proxy.ts`, `src/lib/auth/session.ts`)**:
  - `@supabase/ssr` cookies enforce `HttpOnly=true`, `SameSite=Lax`, `Path=/`, and `Secure=true` over HTTPS.
  - `src/proxy.ts` refreshes active tokens and optimistically redirects unauthenticated requests from `/account/**` and `/admin/**` to `/login?next=...`.
  - Server Components and Route Handlers validate sessions via `await supabase.auth.getUser()` and fail-closed on `SUSPENDED` / `DELETED` profiles.
  - `src/services/logger.service.ts` automatically masks `token`, `otp`, `verificationCode`, `challengeToken`, `secret`, `password`, `authorization`, and `cookie` keys, and auth telemetry logs only masked identifiers (`maskEmail`, `maskPhoneE164`).

---

## 5. Role-Based Access Control (RBAC)

- Roles defined in `src/lib/auth/roles.ts`: **`USER`**, **`ADMIN`**, **`SUPER_ADMIN`**.
- New accounts always receive baseline **`USER`** via `handle_new_user()`.
- PostgreSQL RLS blocks all client `INSERT`/`UPDATE`/`DELETE` mutations on `public.user_roles`.
- Elevated assignments (`ADMIN`, `SUPER_ADMIN`) execute strictly server-side in [`roleRepository`](../../src/repositories/role.repository.ts) via `POST/DELETE /api/admin/roles`, guarded by `requireSuperAdminApiContext()` (`403` for `USER` and `ADMIN`), using `service_role` only after verification and appending an immutable `admin_audit_logs` record.
