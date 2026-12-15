// Generates the Supabase Auth email templates in supabase/templates/.
// The hosted project does not read these files: paste each generated file and
// its subject into Supabase (Authentication > Emails > Templates). This script is
// the single source of truth so the six templates share one tested layout.
//
//   node scripts/build-auth-email-templates.mjs           write the templates
//   node scripts/build-auth-email-templates.mjs --check   fail if they are stale
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
export const templateDirectory = join(repoRoot, "supabase", "templates");

// Values mirror the auth state screen (components/entry/auth.css) and the
// identity roles in app/styles/theme.css, so an email looks like the page that
// sent it: entry canvas and glow, raised card, Source Sans 3, 30px/620 heading,
// 15px description, 13px help, full-width 8px-radius action and quiet links.
const light = {
  canvas: "#f7f5fa", // --ui-entry-canvas
  glow: "#ece5f5", // --ui-entry-glow
  card: "#ffffff", // --ui-surface-raised
  border: "#ded5e2", // --ui-border-subtle
  text: "#252327", // --ui-text
  muted: "#625968", // --ui-text-muted
  action: "#583c63", // --ui-action
  onAction: "#fffdf9", // --ui-on-action
  soft: "#ede4f1", // --ui-action-soft
  shadow: "rgba(88,60,99,0.12)", // 12% --ui-action
};
const dark = {
  canvas: "#211b26",
  glow: "#32273c",
  card: "#342c3b",
  border: "#514658",
  text: "#f6f3ed",
  muted: "#c4b9ca",
  action: "#d6bce2",
  onAction: "#281b2e",
  soft: "#43314e",
};

const font = "'Source Sans 3', 'Segoe UI', Helvetica, Arial, sans-serif";

// Supabase template keys, subjects and copy. Wording follows features/entry/copy.ts.
const backToWelcome = { label: "Back to welcome", url: "{{ .SiteURL }}" };
const backToSignIn = { label: "Back to sign in", url: "{{ .SiteURL }}/login" };
const linkHelp = "This link works once and expires soon.";

export const templates = [
  {
    key: "confirmation",
    dashboardName: "Confirm signup",
    subject: "Confirm your email for Project VE",
    preheader: "Confirm your email to finish setting up your Project VE account.",
    heading: "Confirm your email",
    description: "Confirm that <strong>{{ .Email }}</strong> is yours to finish setting up your Project VE account.",
    help: `${linkHelp} If you didn’t create an account, you can ignore this email.`,
    action: { label: "Confirm email", url: "{{ .ConfirmationURL }}" },
    secondary: backToWelcome,
  },
  {
    key: "invite",
    dashboardName: "Invite user",
    subject: "You’re invited to Project VE",
    preheader: "Accept your invitation to create a Project VE account.",
    heading: "You’re invited",
    description: "You’ve been invited to join Project VE with <strong>{{ .Email }}</strong>. Explore ideas, think for yourself and put what you learn into practice.",
    help: `${linkHelp} If you weren’t expecting this invitation, you can ignore this email.`,
    action: { label: "Accept invitation", url: "{{ .ConfirmationURL }}" },
    secondary: backToWelcome,
  },
  {
    key: "magic_link",
    dashboardName: "Magic link",
    subject: "Your Project VE sign-in link",
    preheader: "Use this link to sign in to Project VE.",
    heading: "Sign in to Project VE",
    description: "Use this link to sign in as <strong>{{ .Email }}</strong>.",
    help: `${linkHelp} If you didn’t ask to sign in, you can ignore this email.`,
    action: { label: "Sign in", url: "{{ .ConfirmationURL }}" },
    secondary: backToSignIn,
  },
  {
    key: "recovery",
    dashboardName: "Reset password",
    subject: "Reset your Project VE password",
    preheader: "Choose a new password for your Project VE account.",
    heading: "Reset your password",
    description: "We received a request to reset the password for <strong>{{ .Email }}</strong>. Choose a new password to continue.",
    help: `${linkHelp} If you didn’t ask to reset your password, you can ignore this email. Your password won’t change.`,
    action: { label: "Choose a new password", url: "{{ .ConfirmationURL }}" },
    secondary: backToSignIn,
  },
  {
    key: "email_change",
    dashboardName: "Change email address",
    subject: "Confirm your new email address for Project VE",
    preheader: "Confirm the change to your Project VE email address.",
    heading: "Confirm your new email",
    description: "Confirm the change from <strong>{{ .Email }}</strong> to <strong>{{ .NewEmail }}</strong> for your Project VE account.",
    help: `${linkHelp} If you didn’t request this change, don’t use this link, and reset your password.`,
    action: { label: "Confirm new email", url: "{{ .ConfirmationURL }}" },
    secondary: backToSignIn,
  },
  {
    key: "reauthentication",
    dashboardName: "Reauthentication",
    subject: "Your Project VE verification code",
    preheader: "Your Project VE verification code.",
    heading: "Confirm it’s you",
    description: "Enter this code to continue.",
    help: "This code expires soon. If you didn’t ask for it, you can ignore this email.",
    code: "{{ .Token }}",
  },
];

function brand() {
  const words = `project <span style="font-weight:600;">v<span style="font-weight:500;">/</span>e</span>`;
  return `<a href="{{ .SiteURL }}" target="_blank" style="text-decoration:none;color:${light.text};" class="ve-text">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding-right:10px;vertical-align:middle;">
                      <img src="{{ .SiteURL }}/brand/aperture-a2-ink-96.png" width="24" height="24" alt="" class="ve-mark-light" style="display:block;width:24px;height:24px;border:0;">
                      <!--[if !mso]><!--><img src="{{ .SiteURL }}/brand/aperture-a2-light-96.png" width="24" height="24" alt="" class="ve-mark-dark" style="display:none;width:24px;height:24px;border:0;"><!--<![endif]-->
                    </td>
                    <td style="vertical-align:middle;font-family:${font};font-size:21px;line-height:24px;font-weight:600;letter-spacing:-0.4px;color:${light.text};white-space:nowrap;" class="ve-text ve-brand" aria-label="Project VE">${words}</td>
                  </tr>
                </table>
              </a>`;
}

function actionBlock(template) {
  if (template.code) {
    return `<p style="margin:25px 0 0;padding:20px;background-color:${light.soft};border-radius:10px;font-family:${font};font-size:34px;line-height:40px;font-weight:650;letter-spacing:6px;color:${light.text};text-align:center;" class="ve-code">${template.code}</p>`;
  }
  const { label, url } = template.action;
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:25px 0 0;">
                <tr>
                  <td align="center" bgcolor="${light.action}" style="border-radius:8px;" class="ve-button-cell">
                    <a href="${url}" target="_blank" style="display:block;padding:14px 18px;font-family:${font};font-size:14px;line-height:19px;font-weight:600;color:${light.onAction};text-decoration:none;text-align:center;border-radius:8px;" class="ve-button">${label}</a>
                  </td>
                </tr>
              </table>`;
}

function secondaryBlock(template) {
  if (!template.secondary) return "";
  const { label, url } = template.secondary;
  return `
              <p style="margin:16px 0 0;font-family:${font};font-size:13px;line-height:20px;"><a href="${url}" target="_blank" style="color:${light.muted};text-decoration:none;" class="ve-muted">${label}</a></p>`;
}

function fallbackBlock(template) {
  if (!template.action) return "";
  const { url } = template.action;
  return `
              <p style="margin:22px 0 0;padding-top:18px;border-top:1px solid ${light.border};font-family:${font};font-size:12px;line-height:18px;color:${light.muted};word-break:break-all;" class="ve-muted ve-rule">Button not working? Copy this link into your browser:<br><a href="${url}" target="_blank" style="color:${light.muted};text-decoration:underline;" class="ve-muted">${url}</a></p>`;
}

export function renderTemplate(template) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${template.subject}</title>
  <style>
    @font-face { font-family: 'Source Sans 3'; font-style: normal; font-weight: 200 900; font-display: swap; src: url('{{ .SiteURL }}/fonts/source-sans/SourceSans3.woff2') format('woff2'); }
    body { margin: 0; padding: 0; width: 100%; -webkit-text-size-adjust: 100%; }
    @media (max-width: 600px) {
      .ve-card { padding: 28px 24px !important; border-radius: 16px !important; }
      .ve-heading { font-size: 28px !important; }
      .ve-brand { font-size: 18px !important; }
    }
    @media (prefers-color-scheme: dark) {
      .ve-body { background-color: ${dark.canvas} !important; }
      .ve-canvas { background-color: ${dark.canvas} !important; background-image: radial-gradient(ellipse at 50% 18%, ${dark.glow}, transparent 65%) !important; }
      .ve-card { background-color: ${dark.card} !important; border-color: ${dark.border} !important; box-shadow: none !important; }
      .ve-text, .ve-heading, .ve-code, .ve-text a { color: ${dark.text} !important; }
      .ve-muted, .ve-muted a, .ve-legal a { color: ${dark.muted} !important; }
      .ve-rule { border-color: ${dark.border} !important; }
      .ve-button-cell { background-color: ${dark.action} !important; }
      .ve-button { color: ${dark.onAction} !important; }
      .ve-code { background-color: ${dark.soft} !important; }
      .ve-mark-light { display: none !important; }
      .ve-mark-dark { display: block !important; }
    }
  </style>
</head>
<body class="ve-body" style="margin:0;padding:0;background-color:${light.canvas};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${template.preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${light.canvas}" class="ve-canvas" style="background-color:${light.canvas};background-image:radial-gradient(ellipse at 50% 18%, ${light.glow}, transparent 65%);">
    <tr>
      <td align="center" style="padding:28px 16px 40px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:440px;">
          <tr>
            <td style="padding:0 0 26px;">
              ${brand()}
            </td>
          </tr>
          <tr>
            <td class="ve-card" style="padding:35px;background-color:${light.card};border:1px solid ${light.border};border-radius:20px;box-shadow:0 16px 45px ${light.shadow};">
              <h1 class="ve-heading" style="margin:0;font-family:${font};font-size:30px;line-height:1.15;font-weight:620;letter-spacing:-0.7px;color:${light.text};">${template.heading}</h1>
              <p style="margin:9px 0 0;font-family:${font};font-size:15px;line-height:1.55;color:${light.muted};" class="ve-muted">${template.description}</p>
              <p style="margin:18px 0 0;font-family:${font};font-size:13px;line-height:1.6;color:${light.muted};" class="ve-muted">${template.help}</p>
              ${actionBlock(template)}${secondaryBlock(template)}${fallbackBlock(template)}
            </td>
          </tr>
          <tr>
            <td align="center" class="ve-legal" style="padding:22px 0 0;font-family:${font};font-size:11px;line-height:16px;color:${light.muted};">
              <a href="{{ .SiteURL }}/terms" target="_blank" style="color:${light.muted};text-decoration:none;">Terms</a>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
              <a href="{{ .SiteURL }}/privacy" target="_blank" style="color:${light.muted};text-decoration:none;">Privacy</a>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
              <a href="{{ .SiteURL }}/support" target="_blank" style="color:${light.muted};text-decoration:none;">Support</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;
}

export function templatePath(template) {
  return join(templateDirectory, `${template.key}.html`);
}

function main() {
  const check = process.argv.includes("--check");
  const stale = [];
  mkdirSync(templateDirectory, { recursive: true });
  for (const template of templates) {
    const expected = renderTemplate(template);
    const path = templatePath(template);
    if (check) {
      let current = null;
      try { current = readFileSync(path, "utf8"); } catch { current = null; }
      if (current !== expected) stale.push(path);
    } else {
      writeFileSync(path, expected);
    }
  }
  if (check && stale.length > 0) {
    console.error(`Stale auth email templates; run node scripts/build-auth-email-templates.mjs:\n${stale.join("\n")}`);
    process.exit(1);
  }
  console.log(check ? "Auth email templates are current." : `Wrote ${templates.length} auth email templates to supabase/templates/.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
