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

// Identity colours from app/styles/theme.css (--ui-* roles).
const colour = {
  canvas: "#f6f3ed",
  surface: "#fffdf9",
  text: "#252327",
  muted: "#625968",
  border: "#ded5e2",
  action: "#583c63",
  actionText: "#ffffff",
  soft: "#ede4f1",
  darkCanvas: "#201c23",
  darkSurface: "#2b2530",
  darkText: "#f6f3ed",
  darkMuted: "#c4b9ca",
  darkBorder: "#514658",
  darkAction: "#d6bce2",
  darkActionText: "#201c23",
  darkSoft: "#43314e",
};

const sans = "'Source Sans 3', 'Segoe UI', Helvetica, Arial, sans-serif";
const serif = "'Source Serif 4', Georgia, 'Times New Roman', serif";

// Supabase template keys, subjects and copy. Wording follows features/entry/copy.ts.
export const templates = [
  {
    key: "confirmation",
    dashboardName: "Confirm signup",
    subject: "Confirm your email for Project VE",
    preheader: "Confirm your email to finish setting up your Project VE account.",
    heading: "Confirm your email",
    paragraphs: [
      "Thanks for joining Project VE. Confirm that <strong>{{ .Email }}</strong> is yours to finish setting up your account.",
      "Then pick up where you left off. There’s more to discover.",
    ],
    action: { label: "Confirm email", url: "{{ .ConfirmationURL }}" },
    note: "If you didn’t create a Project VE account, you can ignore this email. No account will be activated.",
  },
  {
    key: "invite",
    dashboardName: "Invite user",
    subject: "You’re invited to Project VE",
    preheader: "Accept your invitation to create a Project VE account.",
    heading: "You’re invited",
    paragraphs: [
      "You’ve been invited to create a Project VE account with <strong>{{ .Email }}</strong>.",
      "Explore ideas, think for yourself and put what you learn into practice.",
    ],
    action: { label: "Accept invitation", url: "{{ .ConfirmationURL }}" },
    note: "If you weren’t expecting this invitation, you can ignore this email.",
  },
  {
    key: "magic_link",
    dashboardName: "Magic link",
    subject: "Your Project VE sign-in link",
    preheader: "Use this link to sign in to Project VE.",
    heading: "Sign in to Project VE",
    paragraphs: [
      "Use the button below to sign in as <strong>{{ .Email }}</strong>.",
    ],
    action: { label: "Sign in", url: "{{ .ConfirmationURL }}" },
    note: "If you didn’t ask to sign in, you can ignore this email.",
  },
  {
    key: "recovery",
    dashboardName: "Reset password",
    subject: "Reset your Project VE password",
    preheader: "Choose a new password for your Project VE account.",
    heading: "Reset your password",
    paragraphs: [
      "We received a request to reset the password for <strong>{{ .Email }}</strong>.",
      "Choose a new password using the button below.",
    ],
    action: { label: "Choose a new password", url: "{{ .ConfirmationURL }}" },
    note: "If you didn’t ask to reset your password, you can ignore this email. Your password won’t change.",
  },
  {
    key: "email_change",
    dashboardName: "Change email address",
    subject: "Confirm your new email address for Project VE",
    preheader: "Confirm the change to your Project VE email address.",
    heading: "Confirm your new email address",
    paragraphs: [
      "You asked to change the email address for your Project VE account from <strong>{{ .Email }}</strong> to <strong>{{ .NewEmail }}</strong>.",
      "Confirm the change using the button below.",
    ],
    action: { label: "Confirm new email", url: "{{ .ConfirmationURL }}" },
    note: "If you didn’t request this change, don’t use the button. Reset your password to keep your account secure.",
  },
  {
    key: "reauthentication",
    dashboardName: "Reauthentication",
    subject: "Your Project VE verification code",
    preheader: "Your Project VE verification code.",
    heading: "Confirm it’s you",
    paragraphs: ["Enter this code to continue:"],
    code: "{{ .Token }}",
    note: "If you didn’t ask for this code, you can ignore this email. Someone may have typed your email address by mistake.",
  },
];

function paragraph(html) {
  return `<p style="margin:0 0 16px;font-family:${sans};font-size:17px;line-height:26px;color:${colour.text};" class="ve-text">${html}</p>`;
}

function button({ label, url }) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px;">
                <tr>
                  <td align="center" bgcolor="${colour.action}" style="border-radius:999px;" class="ve-button-cell">
                    <a href="${url}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${sans};font-size:17px;line-height:20px;font-weight:600;color:${colour.actionText};text-decoration:none;border-radius:999px;" class="ve-button">${label}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-family:${sans};font-size:14px;line-height:20px;color:${colour.muted};" class="ve-muted">If the button doesn’t work, copy this link into your browser:</p>
              <p style="margin:0 0 24px;font-family:${sans};font-size:14px;line-height:20px;word-break:break-all;" class="ve-muted"><a href="${url}" target="_blank" style="color:${colour.action};text-decoration:underline;" class="ve-link">${url}</a></p>
              <p style="margin:0 0 24px;font-family:${sans};font-size:14px;line-height:20px;color:${colour.muted};" class="ve-muted">This link works once and expires soon.</p>`;
}

function code(value) {
  return `<p style="margin:8px 0 24px;padding:16px 24px;background-color:${colour.soft};border-radius:12px;font-family:${sans};font-size:32px;line-height:40px;font-weight:700;letter-spacing:6px;color:${colour.text};text-align:center;" class="ve-code">${value}</p>
              <p style="margin:0 0 24px;font-family:${sans};font-size:14px;line-height:20px;color:${colour.muted};" class="ve-muted">This code expires soon.</p>`;
}

export function renderTemplate(template) {
  const body = [
    ...template.paragraphs.map(paragraph),
    template.action ? button(template.action) : code(template.code),
  ].join("\n              ");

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
    body { margin: 0; padding: 0; width: 100%; -webkit-text-size-adjust: 100%; }
    a { color: ${colour.action}; }
    @media (max-width: 620px) {
      .ve-card { padding: 28px 22px !important; }
      .ve-heading { font-size: 26px !important; line-height: 32px !important; }
    }
    @media (prefers-color-scheme: dark) {
      .ve-body, .ve-canvas { background-color: ${colour.darkCanvas} !important; }
      .ve-card { background-color: ${colour.darkSurface} !important; border-color: ${colour.darkBorder} !important; }
      .ve-heading, .ve-text, .ve-wordmark, .ve-code { color: ${colour.darkText} !important; }
      .ve-muted, .ve-footer { color: ${colour.darkMuted} !important; }
      .ve-link, .ve-footer a { color: ${colour.darkAction} !important; }
      .ve-button-cell { background-color: ${colour.darkAction} !important; }
      .ve-button { color: ${colour.darkActionText} !important; }
      .ve-code { background-color: ${colour.darkSoft} !important; }
      .ve-rule { border-color: ${colour.darkBorder} !important; }
    }
  </style>
</head>
<body class="ve-body" style="margin:0;padding:0;background-color:${colour.canvas};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${template.preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="ve-canvas" style="background-color:${colour.canvas};">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;">
          <tr>
            <td style="padding:0 4px 20px;">
              <a href="{{ .SiteURL }}" target="_blank" style="text-decoration:none;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding-right:10px;vertical-align:middle;">
                      <img src="{{ .SiteURL }}/brand/aperture-a2-192.png" width="32" height="32" alt="Project VE" style="display:block;width:32px;height:32px;border:0;border-radius:8px;background-color:${colour.surface};">
                    </td>
                    <td style="vertical-align:middle;font-family:${sans};font-size:20px;line-height:24px;color:${colour.text};" class="ve-wordmark">project <strong>v/e</strong></td>
                  </tr>
                </table>
              </a>
            </td>
          </tr>
          <tr>
            <td class="ve-card" style="padding:36px 40px;background-color:${colour.surface};border:1px solid ${colour.border};border-radius:20px;">
              <h1 class="ve-heading" style="margin:0 0 20px;font-family:${serif};font-size:30px;line-height:36px;font-weight:600;color:${colour.text};">${template.heading}</h1>
              ${body}
              <hr class="ve-rule" style="margin:0 0 20px;border:0;border-top:1px solid ${colour.border};">
              <p style="margin:0;font-family:${sans};font-size:14px;line-height:20px;color:${colour.muted};" class="ve-muted">${template.note}</p>
            </td>
          </tr>
          <tr>
            <td class="ve-footer" style="padding:20px 4px 0;font-family:${sans};font-size:13px;line-height:20px;color:${colour.muted};">
              Let curiosity lead.<br>
              <a href="{{ .SiteURL }}/terms" target="_blank" style="color:${colour.muted};text-decoration:underline;">Terms</a> &middot;
              <a href="{{ .SiteURL }}/privacy" target="_blank" style="color:${colour.muted};text-decoration:underline;">Privacy</a> &middot;
              <a href="{{ .SiteURL }}/support" target="_blank" style="color:${colour.muted};text-decoration:underline;">Support</a>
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
