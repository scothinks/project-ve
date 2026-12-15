import { NextRequest, NextResponse } from "next/server";
import { buildConfirmedLoginPath } from "@/lib/auth-confirmation";
import { getSafeAuthNextPath } from "@/lib/auth-redirect";
import { normalizeEmailInput, sanitizePlainTextInput } from "@/lib/input-safety";
import { normalizeReferralInviteKind, normalizeReferralInviteToken } from "@/lib/referral-invites";
import { getRiskContext, verifyTurnstileToken } from "@/lib/auth-risk";
import { isSupabaseAuthCaptchaEnforced, toFriendlyAuthError } from "@/lib/auth-captcha";
import {
  getOptionalStringField,
  getStringField,
  readJsonObject,
  validationErrorResponse,
  type ValidationIssue,
} from "@/lib/request-validation";
import { isDemoMode } from "@/lib/app-mode";
import { assertRequiredSecurityEnv } from "@/lib/security-env";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { createPlainSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { nullableRpcText } from "@/lib/supabase-rpc";

export async function POST(request: NextRequest) {
  assertRequiredSecurityEnv("password signup");

  const bodyResult = await readJsonObject(request);

  if (!bodyResult.ok) {
    return validationErrorResponse(bodyResult.issues);
  }

  const issues: ValidationIssue[] = [];
  const rawEmail = getStringField(bodyResult.data, "email", issues);
  const password = getStringField(bodyResult.data, "password", issues, { minLength: 8 });
  const rawFullName = getStringField(bodyResult.data, "fullName", issues, { minLength: 2 });
  const captchaToken = getOptionalStringField(bodyResult.data, "captchaToken", issues);
  const rawNextPath = getOptionalStringField(bodyResult.data, "nextPath", issues, {
    maxLength: 2048,
  });
  const rawReferralCode = getOptionalStringField(bodyResult.data, "referralCode", issues, {
    maxLength: 128,
  });
  const referralKind = normalizeReferralInviteKind(
    getOptionalStringField(bodyResult.data, "referralKind", issues),
  );
  const email = normalizeEmailInput(rawEmail ?? "");
  const fullName = sanitizePlainTextInput(rawFullName ?? "", 120).trim();
  const nextPath = getSafeAuthNextPath(rawNextPath);
  const referralCode = rawReferralCode
    ? normalizeReferralInviteToken(rawReferralCode, referralKind)
    : "";

  if (!email) {
    issues.push({ path: "email", message: "Expected a valid email address." });
  }

  if (issues.length > 0 || !password || !fullName) {
    return validationErrorResponse(issues);
  }

  if (isDemoMode) {
    return NextResponse.json({ email, sessionExists: true });
  }

  if (!isSupabaseConfigured) {
    return NextResponse.json(
      { error: "Account creation is unavailable until the live backend is configured." },
      { status: 503 },
    );
  }

  const { ipAddress, ipHash, deviceHash } = getRiskContext(request);
  const emailDomain = email.split("@")[1] ?? "";
  // A Turnstile token is single-use. When Supabase Auth CAPTCHA is enforced,
  // Supabase verifies it during signUp, so the route only requires one to be
  // present. Otherwise the route verifies it here (lib/auth-captcha.ts).
  const supabaseVerifiesCaptcha = isSupabaseAuthCaptchaEnforced();
  const captchaPassed = supabaseVerifiesCaptcha
    ? Boolean(captchaToken)
    : await verifyTurnstileToken(captchaToken, ipAddress);

  if (!captchaPassed) {
    return NextResponse.json(
      { error: "Please complete the signup check and try again." },
      { status: 400 },
    );
  }

  const plainSupabase = createPlainSupabaseClient();
  const serverSupabase = await createSupabaseServerClient();

  if (!plainSupabase || !serverSupabase) {
    return NextResponse.json({ error: "Auth is not configured." }, { status: 500 });
  }

  const { error: attemptError } = await plainSupabase.rpc("record_signup_attempt", {
    p_email_domain: emailDomain,
    p_ip_hash: nullableRpcText(ipHash),
    p_device_hash: nullableRpcText(deviceHash),
    p_captcha_passed: captchaPassed,
  });

  if (attemptError) {
    return NextResponse.json({ error: attemptError.message }, { status: 400 });
  }

  const confirmedLoginPath = buildConfirmedLoginPath({
    nextPath,
    referralCode,
    referralKind,
  });

  const { data, error } = await serverSupabase.auth.signUp({
    email,
    password,
    options: {
      // Forward the token only when Supabase is its verifier; otherwise it was
      // already redeemed above.
      captchaToken: supabaseVerifiesCaptcha ? captchaToken ?? undefined : undefined,
      emailRedirectTo: `${request.nextUrl.origin}/auth/callback?next=${encodeURIComponent(
        confirmedLoginPath,
      )}`,
      data: {
        display_name: fullName,
        full_name: fullName,
        name: fullName,
      },
    },
  });

  if (error) {
    return NextResponse.json({ error: toFriendlyAuthError(error.message) }, { status: 400 });
  }

  return NextResponse.json({
    email,
    sessionExists: Boolean(data.session),
  });
}
