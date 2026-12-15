// Baseline HTTP security headers (#145), applied to every route by next.config.ts.
//
// Enforced now: MIME sniffing protection, a referrer policy and frame protection
// (X-Frame-Options plus CSP frame-ancestors, which report-only mode ignores).
// The full Content-Security-Policy starts in report-only mode, so violations only
// appear in the browser console. Before enforcing it, replace 'unsafe-inline'
// scripts with nonces and check the console on the entry, lesson, media, admin and
// notification screens. Rollout plan: docs/auth-security.md, "Security headers".

export type SecurityHeader = { key: string; value: string };

function originOf(url: string | undefined) {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function buildContentSecurityPolicy(supabaseUrl?: string) {
  const supabase = originOf(supabaseUrl);
  const supabaseRealtime = supabase ? supabase.replace(/^http/, "ws") : null;
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js bootstraps with inline scripts; nonces are the enforcement step.
    "script-src": ["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://images.unsplash.com", ...(supabase ? [supabase] : [])],
    // Private media is proxied through /api/media on this origin.
    "media-src": ["'self'", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(supabase ? [supabase] : []), ...(supabaseRealtime ? [supabaseRealtime] : [])],
    "frame-src": ["https://challenges.cloudflare.com"],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "form-action": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

export function buildSecurityHeaders(supabaseUrl?: string): SecurityHeader[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    { key: "Content-Security-Policy-Report-Only", value: buildContentSecurityPolicy(supabaseUrl) },
  ];
}
