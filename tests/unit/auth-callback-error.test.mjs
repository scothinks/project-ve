import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  authCallbackFailedMessage,
  authCancelledMessage,
  authLinkExpiredMessage,
  readAuthCallbackError,
} from "../../lib/auth-callback-error.ts";

test("no error parameters means no callback error", () => {
  assert.equal(readAuthCallbackError(new URLSearchParams("code=abc&next=%2Fdashboard")), null);
});

test("a Supabase server error maps to the fixed failure message, not provider text", () => {
  const result = readAuthCallbackError(
    new URLSearchParams(
      "error=server_error&error_code=unexpected_failure&error_description=Database+error+saving+new+user",
    ),
  );
  assert.deepEqual(result, {
    error: "server_error",
    errorCode: "unexpected_failure",
    message: authCallbackFailedMessage,
  });
  assert.doesNotMatch(result.message, /Database/);
});

test("expired links and cancelled sign-ins get specific messages", () => {
  assert.equal(
    readAuthCallbackError(new URLSearchParams("error=access_denied&error_code=otp_expired")).message,
    authLinkExpiredMessage,
  );
  assert.equal(
    readAuthCallbackError(new URLSearchParams("error=access_denied")).message,
    authCancelledMessage,
  );
});

test("the callback and login form surface provider errors instead of dropping them", () => {
  const callback = readFileSync(new URL("../../app/auth/callback/route.ts", import.meta.url), "utf8");
  assert.match(callback, /code \? null : readAuthCallbackError\(request\.nextUrl\.searchParams\)/);
  assert.match(callback, /createLoginRedirect\(request, providerError\.message\)/);
  assert.doesNotMatch(callback, /error_description/);

  const form = readFileSync(new URL("../../features/entry/use-account-form.ts", import.meta.url), "utf8");
  assert.match(form, /readAuthCallbackError\(new URLSearchParams\(window\.location\.hash\.slice\(1\)\)\)/);
});
