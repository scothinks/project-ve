// Turnstile ownership for Supabase Auth (#143).
//
// A Turnstile token can be redeemed once. Exactly one party verifies each token:
// - Not enforced (default): Supabase Auth CAPTCHA is off. The signup and Google
//   signup routes verify the token themselves; sign-in, reset and resend send none.
// - Enforced (NEXT_PUBLIC_SUPABASE_AUTH_CAPTCHA=enforced): Supabase Auth verifies
//   tokens. The app forwards a fresh token with signup, sign-in, password reset and
//   confirmation resend and never redeems those tokens itself. Google signup still
//   verifies its own token, because Supabase does not check CAPTCHA on OAuth.
//
// Enable Supabase CAPTCHA (provider Turnstile) and set this flag together; see
// docs/auth-security.md for the order.

export type AuthCaptchaContext = "signup" | "login" | "forgot" | "reset-resend" | "confirm-resend";

export type AuthCaptchaState = {
  hasSiteKey: boolean;
  enforced: boolean;
  authMode: "login" | "signup";
  forgot: boolean;
  resetEmailSent: boolean;
  confirmationEmail: boolean;
  emailConfirmed: boolean;
  isPasswordRecovery: boolean;
};

export function isSupabaseAuthCaptchaEnforced(value = process.env.NEXT_PUBLIC_SUPABASE_AUTH_CAPTCHA) {
  return value === "enforced";
}

// Which Turnstile widget the current entry view needs, or null for none. Each
// distinct context renders a fresh widget in that view's container.
export function getAuthCaptchaContext(state: AuthCaptchaState): AuthCaptchaContext | null {
  if (!state.hasSiteKey || state.emailConfirmed || state.isPasswordRecovery) {
    return null;
  }

  if (state.confirmationEmail) {
    return state.enforced ? "confirm-resend" : null;
  }

  if (state.forgot) {
    if (!state.enforced) return null;
    return state.resetEmailSent ? "reset-resend" : "forgot";
  }

  if (state.authMode === "signup") {
    return "signup";
  }

  return state.enforced ? "login" : null;
}

// Signup keeps its visible check. Elsewhere the widget stays hidden unless
// Cloudflare needs the visitor to interact, which preserves the entry design.
export function getAuthCaptchaAppearance(context: AuthCaptchaContext) {
  return context === "signup" ? "always" : "interaction-only";
}

export const authCaptchaRequiredMessage = "Complete the security check and try again.";

// Supabase reports CAPTCHA failures as "captcha protection: request disallowed (…)".
export function toFriendlyAuthError(message: string) {
  return /captcha/i.test(message) ? authCaptchaRequiredMessage : message;
}
