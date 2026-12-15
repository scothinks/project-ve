// Read-only hosted Supabase Auth configuration summary for release qualification.
// Reports only non-secret settings; secrets are reduced to "configured" booleans.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const index = process.argv.indexOf("--out");
const outputPath = resolve(index >= 0 ? process.argv[index + 1] : "artifacts/hosted-auth-config.json");
const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
const projectRef = process.env.SUPABASE_PROJECT_REF;
const appUrl = process.env.HOSTED_APP_URL;

const report = { generatedAt: new Date().toISOString(), status: "blocked", settings: null, checks: null };

const configured = (value) => typeof value === "string" ? value.trim().length > 0 : Boolean(value);

try {
  if (!accessToken || !projectRef) throw new Error("SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF are required.");
  const response = await fetch(`https://api.supabase.com/v1/projects/${encodeURIComponent(projectRef)}/config/auth`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error(`Supabase Management API returned HTTP ${response.status} for /config/auth.`);
  const config = await response.json();
  const allowList = String(config.uri_allow_list ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
  report.settings = {
    siteUrl: config.site_url ?? null,
    redirectAllowList: allowList,
    signupDisabled: config.disable_signup === true,
    emailProviderEnabled: config.external_email_enabled === true,
    emailAutoconfirm: config.mailer_autoconfirm === true,
    customSmtpConfigured: configured(config.smtp_host),
    googleProviderEnabled: config.external_google_enabled === true,
    googleClientConfigured: configured(config.external_google_client_id),
    captchaEnabled: config.security_captcha_enabled === true,
    captchaProvider: config.security_captcha_provider ?? null,
    passwordMinLength: config.password_min_length ?? null,
    emailRateLimitPerHour: config.rate_limit_email_sent ?? null,
  };
  const appOrigin = appUrl ? new URL(appUrl).origin : null;
  const allowed = (path) => appOrigin !== null && allowList.some((entry) => {
    const pattern = entry
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\*\*/g, "\u0000")
      .replace(/\*/g, "[^/]*")
      .replace(/\u0000/g, ".*");
    return new RegExp(`^${pattern}$`).test(`${appOrigin}${path}`);
  });
  report.checks = {
    siteUrlMatchesApp: appOrigin !== null && String(config.site_url ?? "").replace(/\/$/, "") === appOrigin,
    authCallbackAllowed: allowed("/auth/callback"),
    emailConfirmationRequired: config.external_email_enabled === true && config.mailer_autoconfirm !== true,
    customSmtpConfigured: report.settings.customSmtpConfigured,
    captchaEnabled: report.settings.captchaEnabled,
  };
  report.status = Object.values(report.checks).every(Boolean) ? "pass" : "review";
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
}

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (report.status === "blocked") process.exitCode = 1;
