# Auth Security Configuration

Production auth must fail closed when anti-abuse secrets are missing.

Required production environment:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
TURNSTILE_SECRET_KEY
FRAUD_HASH_SALT
OAUTH_SIGNUP_PROOF_SECRET
SUPABASE_SERVICE_ROLE_KEY
```

Production flags: `NEXT_PUBLIC_SUPABASE_AUTH_CAPTCHA=enforced` (see Supabase
CAPTCHA below) and `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` (owner decision,
15 Dec 2026: Google sign-in is offered through the protected signup path).

`NEXT_PUBLIC_SUPABASE_ANON_KEY` remains accepted as a legacy substitute for
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Development can use local fallback values for fraud hashing and OAuth proof
signing. Production cannot.

## Supabase CAPTCHA

A Turnstile token can be redeemed once, so each request has exactly one verifier
(#143, `lib/auth-captcha.ts`):

| Mode | Who verifies | Requests that carry a token |
| --- | --- | --- |
| Not enforced (default) | The app: `/api/auth/signup` and `/api/auth/oauth-signup/prepare` | Signup and Google signup only |
| `NEXT_PUBLIC_SUPABASE_AUTH_CAPTCHA=enforced` | Supabase Auth, with Turnstile as its CAPTCHA provider | Signup, password sign-in, password reset and confirmation resend; Google signup still verifies its own token, because Supabase does not check CAPTCHA on OAuth |

In enforced mode the signup route requires a token but does not redeem it; it
forwards it to `auth.signUp`. Sign-in, reset and resend views render an
interaction-only widget, which stays hidden unless Cloudflare needs the visitor
to interact. Signup keeps its visible check.

Enforcement is the final boundary for direct Auth API calls that bypass the app,
so production must run enforced. Enable it in this order:

1. Set `NEXT_PUBLIC_SUPABASE_AUTH_CAPTCHA=enforced` in Vercel Production and
   redeploy. Nothing breaks while Supabase CAPTCHA is still off: Supabase ignores
   the forwarded tokens, and the app stops redeeming signup tokens itself, so
   signup briefly relies on Supabase's rate limits alone, as direct Auth API
   calls already did. Keep that gap short.
2. In Supabase (Authentication > Attack Protection), enable CAPTCHA with provider
   Cloudflare Turnstile and the widget's secret key.
3. Smoke-test signup, sign-in, password reset, resend and Google sign-in in a
   normal browser.

Do not reverse steps 1 and 2. With Supabase CAPTCHA on and the flag unset, the
app redeems the signup token before Supabase sees it, and sign-in, reset and
resend send no token, so all of them fail.

To roll back, disable Supabase CAPTCHA first, then unset the flag and redeploy.
Automated browsers can be refused by Turnstile (error 300010); test by hand.

Supabase's minimum password length must match the app's 8 characters
(Authentication > Providers > Email).

Do not treat `auth.users.raw_user_meta_data` as a proof source. User metadata is
client-settable and is only safe for profile display fields such as name/avatar,
not risk or authorization decisions.

## Auth callback errors

When Supabase Auth cannot finish a sign-in, it redirects to `/auth/callback` (or
the Site URL) with `error`, `error_code` and `error_description` and no code.
`lib/auth-callback-error.ts` turns that into a fixed message on `/login`: an
expired link, a cancelled sign-in, or a general failure. Provider text such as
`error_description` is never shown. The callback logs only `error` and
`error_code`. Look for the cause in the Supabase Auth and Postgres logs.

Google sign-up failed in production on 15 Dec 2026 for this reason. Supabase
returned `server_error` because `public.sanitize_url_value` used a regex
repetition bound of 1,000, and Postgres rejects bounds above 255 (2201B). Google
always supplies a profile picture, so creating the profile in `handle_new_user`
failed. Migration `20261215120000_fix_sanitize_url_value_repetition_bound.sql`
checks the length separately. `supabase/tests/database/profile_url_sanitization.sql`
covers it.

## Auth emails

Production sends Supabase Auth email through Resend as custom SMTP (#144).
Configure it only in the Supabase dashboard (Authentication > Emails > SMTP
Settings); the Resend API key never enters the repository. Verified 15 Dec 2026:
sender `no-reply@ayikaai.com`, host `smtp.resend.com` on port 465, and an Auth
email rate limit of 30 per hour. The built-in Supabase
sender is not usable for public signup: it allows only a few emails per hour and
delivers only to project team addresses.

The six Auth email templates are generated from
`scripts/build-auth-email-templates.mjs` into `supabase/templates/`, together with
their subjects. The hosted project does not read these files. The layout mirrors
the auth state screen (`components/entry/auth.css`): entry canvas and glow, the
raised card, Source Sans 3 and the same heading, text, button and footer scale,
with a `prefers-color-scheme: dark` variant. The header mark and web font load
from the deployed site (`public/brand/aperture-a2-ink-96.png`,
`public/brand/aperture-a2-light-96.png`, `public/fonts/source-sans/`). Clients
that block remote fonts or images fall back to system sans and the text wordmark.
The marks are exported from the vector master by
`node scripts/export-email-brand-marks.mjs`.

After changing the generator:

1. Run `node scripts/build-auth-email-templates.mjs`.
2. Run `node --test tests/unit/auth-email-templates.test.mjs`, which also fails
   when committed templates are stale, an asset is missing or a mark drifts from
   the master.
3. Deploy any new public assets to production first, then paste each changed
   file and its subject into Supabase (Authentication > Emails > Templates).

| Supabase template | File | Subject |
| --- | --- | --- |
| Confirm signup | `confirmation.html` | Confirm your email for Project VE |
| Invite user | `invite.html` | You’re invited to Project VE |
| Magic link | `magic_link.html` | Your Project VE sign-in link |
| Change email address | `email_change.html` | Confirm your new email address for Project VE |
| Reset password | `recovery.html` | Reset your Project VE password |
| Reauthentication | `reauthentication.html` | Your Project VE verification code |

Link templates keep Supabase's `{{ .ConfirmationURL }}`, so the existing
`/auth/callback` code exchange is unchanged. Marks, the font and footer links use
`{{ .SiteURL }}`, which must remain the production origin.

## Security headers

`lib/security-headers.ts` applies these to every route through `next.config.ts`
(#145):

- enforced: `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and
  `Content-Security-Policy: frame-ancestors 'none'`;
- report-only: a full `Content-Security-Policy-Report-Only` allowing this origin,
  Cloudflare Turnstile, the Supabase API and Realtime origins, and Unsplash
  images. Uploaded video also needs `https://*.mux.com` (streams and uploads) and
  `https://storage.googleapis.com` (uploads). Other private media is served
  through `/api/media`, so it needs no extra source.

CSP rollout plan:
1. Run report-only in production and check the browser console on the entry,
   lesson, media, admin, organisation and notification screens.
2. Replace `'unsafe-inline'` scripts with per-request nonces, which Next.js
   supports through middleware.
3. Add a reporting endpoint if console checks are not enough.
4. Enforce the policy once no legitimate violations remain.

`tests/unit/security-headers.test.mjs` asserts the headers.

## Auth redirect allow list

The production Supabase project allows redirects only to
`https://project-ve.vercel.app/**`. Local development uses a separate local
Supabase project (`supabase/config.toml`), so production keeps no localhost
entries.
