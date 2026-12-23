import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildContentSecurityPolicy, buildSecurityHeaders } from "../../lib/security-headers.ts";

const supabaseUrl = "https://project-ref.supabase.co";
const header = (headers, key) => headers.find((entry) => entry.key === key)?.value;

test("baseline headers are enforced on every response", () => {
  const headers = buildSecurityHeaders(supabaseUrl);
  assert.equal(header(headers, "X-Content-Type-Options"), "nosniff");
  assert.equal(header(headers, "Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(header(headers, "X-Frame-Options"), "DENY");
  // Report-only CSP ignores frame-ancestors, so it is also sent enforced.
  assert.equal(header(headers, "Content-Security-Policy"), "frame-ancestors 'none'");
});

test("the full CSP stays report-only until nonces replace inline scripts", () => {
  const headers = buildSecurityHeaders(supabaseUrl);
  const enforced = header(headers, "Content-Security-Policy");
  assert.doesNotMatch(enforced, /script-src|default-src/);
  assert.match(header(headers, "Content-Security-Policy-Report-Only"), /default-src 'self'/);
});

test("the report-only CSP allows Turnstile, Supabase, Realtime and same-origin media", () => {
  const csp = buildContentSecurityPolicy(supabaseUrl);
  assert.match(csp, /script-src [^;]*https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /frame-src https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /connect-src 'self' https:\/\/project-ref\.supabase\.co wss:\/\/project-ref\.supabase\.co/);
  assert.match(csp, /img-src [^;]*https:\/\/project-ref\.supabase\.co/);
  assert.match(csp, /media-src 'self' blob:/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
});

test("a missing or malformed Supabase URL adds no wildcard source", () => {
  for (const value of [undefined, "", "not a url"]) {
    const csp = buildContentSecurityPolicy(value);
    assert.match(csp, /connect-src 'self' https:\/\/\*\.mux\.com https:\/\/storage\.googleapis\.com;/);
    // The video provider's own subdomains are the only wildcard.
    assert.doesNotMatch(csp.replaceAll("https://*.mux.com", ""), /\*/);
  }
});

test("next.config applies the headers to every route", () => {
  const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
  assert.match(config, /source: "\/:path\*",\s*headers: buildSecurityHeaders\(process\.env\.NEXT_PUBLIC_SUPABASE_URL\)/);
});
