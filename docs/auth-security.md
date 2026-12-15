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
Settings); the Resend API key never enters the repository. The built-in Supabase
sender is not usable for public signup: it allows only a few emails per hour and
delivers only to project team addresses.

The six Auth email templates are generated from
`scripts/build-auth-email-templates.mjs` into `supabase/templates/`, together with
their subjects. The hosted project does not read these files. After changing the
generator:

1. Run `node scripts/build-auth-email-templates.mjs`.
2. Run `node --test tests/unit/auth-email-templates.test.mjs`, which also fails
   when committed templates are stale.
3. Paste each changed file and its subject into Supabase (Authentication > Emails
   > Templates).

| Supabase template | File | Subject |
| --- | --- | --- |
| Confirm signup | `confirmation.html` | Confirm your email for Project VE |
| Invite user | `invite.html` | You’re invited to Project VE |
| Magic link | `magic_link.html` | Your Project VE sign-in link |
| Change email address | `email_change.html` | Confirm your new email address for Project VE |
| Reset password | `recovery.html` | Reset your Project VE password |
| Reauthentication | `reauthentication.html` | Your Project VE verification code |

Link templates keep Supabase's `{{ .ConfirmationURL }}`, so the existing
`/auth/callback` code exchange is unchanged. Logos and footer links use
`{{ .SiteURL }}`, which must remain the production origin.
