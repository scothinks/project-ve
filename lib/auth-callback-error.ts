// Supabase Auth reports failures by redirecting with `error`, `error_code` and
// `error_description` instead of a code. The description is provider text and
// is never shown; visitors get a fixed message chosen from the error code.

export const authLinkExpiredMessage =
  "This link has expired or was already used. Request a new one and try again.";
export const authCancelledMessage = "Sign-in was cancelled. You can try again.";
export const authCallbackFailedMessage =
  "We couldn’t finish signing you in. Please try again, or use another sign-in method.";

export type AuthCallbackError = {
  error: string | null;
  errorCode: string | null;
  message: string;
};

export function readAuthCallbackError(params: URLSearchParams): AuthCallbackError | null {
  const error = params.get("error");
  const errorCode = params.get("error_code");

  if (!error && !errorCode) {
    return null;
  }

  let message = authCallbackFailedMessage;

  if (errorCode === "otp_expired") {
    message = authLinkExpiredMessage;
  } else if (error === "access_denied") {
    message = authCancelledMessage;
  }

  return { error, errorCode, message };
}
