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

`NEXT_PUBLIC_SUPABASE_ANON_KEY` remains accepted as a legacy substitute for
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Development can use local fallback values for fraud hashing and OAuth proof
signing. Production cannot.

## Supabase CAPTCHA

Supabase Auth CAPTCHA must be enabled in the linked Supabase project dashboard
for direct Auth API signup protection. The app verifies Turnstile before calling
Auth and also passes the CAPTCHA token to `auth.signUp`, so dashboard-level
CAPTCHA enforcement remains the final boundary for direct Auth API calls that
bypass the app route.

Do not treat `auth.users.raw_user_meta_data` as a proof source. User metadata is
client-settable and is only safe for profile display fields such as name/avatar,
not risk or authorization decisions.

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
