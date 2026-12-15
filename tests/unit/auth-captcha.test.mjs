import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  authCaptchaRequiredMessage,
  getAuthCaptchaAppearance,
  getAuthCaptchaContext,
  isSupabaseAuthCaptchaEnforced,
  toFriendlyAuthError,
} from "../../lib/auth-captcha.ts";

const base = {
  hasSiteKey: true,
  enforced: false,
  authMode: "login",
  forgot: false,
  resetEmailSent: false,
  confirmationEmail: false,
  emailConfirmed: false,
  isPasswordRecovery: false,
};
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("only the exact enforced value turns on Supabase CAPTCHA ownership", () => {
  assert.equal(isSupabaseAuthCaptchaEnforced("enforced"), true);
  for (const value of [undefined, "", "true", "1", "Enforced"]) {
    assert.equal(isSupabaseAuthCaptchaEnforced(value), false, String(value));
  }
});

test("without enforcement only signup renders a widget, as before #143", () => {
  assert.equal(getAuthCaptchaContext({ ...base, authMode: "signup" }), "signup");
  assert.equal(getAuthCaptchaContext(base), null);
  assert.equal(getAuthCaptchaContext({ ...base, forgot: true }), null);
  assert.equal(getAuthCaptchaContext({ ...base, authMode: "signup", confirmationEmail: true }), null);
});

test("with enforcement every Supabase CAPTCHA-protected entry view gets a widget", () => {
  const enforced = { ...base, enforced: true };
  assert.equal(getAuthCaptchaContext({ ...enforced, authMode: "signup" }), "signup");
  assert.equal(getAuthCaptchaContext(enforced), "login");
  assert.equal(getAuthCaptchaContext({ ...enforced, forgot: true }), "forgot");
  assert.equal(getAuthCaptchaContext({ ...enforced, forgot: true, resetEmailSent: true }), "reset-resend");
  assert.equal(getAuthCaptchaContext({ ...enforced, authMode: "signup", confirmationEmail: true }), "confirm-resend");
});

test("views that call no CAPTCHA-protected endpoint render no widget", () => {
  const enforced = { ...base, enforced: true };
  assert.equal(getAuthCaptchaContext({ ...enforced, emailConfirmed: true }), null);
  assert.equal(getAuthCaptchaContext({ ...enforced, isPasswordRecovery: true }), null);
  assert.equal(getAuthCaptchaContext({ ...enforced, hasSiteKey: false, authMode: "signup" }), null);
});

test("signup keeps its visible check; other views stay hidden unless Cloudflare needs interaction", () => {
  assert.equal(getAuthCaptchaAppearance("signup"), "always");
  for (const context of ["login", "forgot", "reset-resend", "confirm-resend"]) {
    assert.equal(getAuthCaptchaAppearance(context), "interaction-only");
  }
});

test("Supabase CAPTCHA rejections become a recoverable message", () => {
  assert.equal(toFriendlyAuthError("captcha protection: request disallowed (invalid-input-response)"), authCaptchaRequiredMessage);
  assert.equal(toFriendlyAuthError("Invalid login credentials"), "Invalid login credentials");
});

test("each token has exactly one verifier in the signup route", () => {
  const route = read("app/api/auth/signup/route.ts");
  assert.match(route, /supabaseVerifiesCaptcha\s*\n?\s*\?\s*Boolean\(captchaToken\)\s*\n?\s*:\s*await verifyTurnstileToken\(captchaToken, ipAddress\)/);
  assert.match(route, /captchaToken: supabaseVerifiesCaptcha \? captchaToken \?\? undefined : undefined/);
});

test("sign-in, password reset and resend forward a Supabase CAPTCHA token", () => {
  const form = read("features/entry/use-account-form.ts");
  assert.match(form, /signInWithPassword\(\{[\s\S]*?options: loginCaptcha/);
  assert.match(form, /resetPasswordForEmail\(safeEmail, \{[\s\S]*?\.\.\.resetCaptchaOptions/);
  assert.match(form, /resend\(\{[\s\S]*?\.\.\.resendCaptchaOptions/);
});

test("the mode transition ghost never clones a live Turnstile frame", () => {
  assert.match(read("features/entry/use-account-motion.ts"), /clone\.querySelectorAll\('iframe'\)\.forEach\(el=>el\.remove\(\)\)/);
});
