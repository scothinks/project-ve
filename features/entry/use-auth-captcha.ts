"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getAuthCaptchaAppearance, type AuthCaptchaContext } from "@/lib/auth-captcha";

const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
export const authCaptchaContainerId = "project-ve-turnstile";

declare global {
  interface Window {
    turnstile?: {
      render: (
        selector: string,
        options: {
          sitekey: string;
          appearance?: "always" | "execute" | "interaction-only";
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove?: (widgetId: string) => void;
    };
  }
}

// Renders one Turnstile widget for the current entry view (see lib/auth-captcha.ts).
// A new context removes the previous widget and renders into the new container.
// Tokens are single-use: callers take a token for one request, then reset.
export function useAuthCaptcha(context: AuthCaptchaContext | null) {
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const widgetRef = useRef<string | null>(null);

  const updateToken = useCallback((token: string | null) => {
    tokenRef.current = token;
    setCaptchaToken(token);
  }, []);

  useEffect(() => {
    if (!turnstileSiteKey || !context) return;
    let disposed = false;
    const appearance = getAuthCaptchaAppearance(context);
    function render() {
      if (disposed || widgetRef.current || !window.turnstile || !document.getElementById(authCaptchaContainerId)) return;
      widgetRef.current = window.turnstile.render(`#${authCaptchaContainerId}`, {
        sitekey: turnstileSiteKey as string,
        appearance,
        callback: updateToken,
        "expired-callback": () => updateToken(null),
        "error-callback": () => updateToken(null),
      });
    }
    let script = document.getElementById("project-ve-turnstile-script") as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script"); script.id = "project-ve-turnstile-script";
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true; script.defer = true; document.body.append(script);
    }
    script.addEventListener("load", render); render();
    return () => {
      disposed = true;
      script?.removeEventListener("load", render);
      if (widgetRef.current) window.turnstile?.remove?.(widgetRef.current);
      widgetRef.current = null;
      updateToken(null);
    };
  }, [context, updateToken]);

  // Waits briefly for a token: an interaction-only widget usually solves itself
  // within a few seconds of the view opening.
  const takeCaptchaToken = useCallback(async (timeoutMs = 8000) => {
    const deadline = Date.now() + timeoutMs;
    while (!tokenRef.current && Date.now() < deadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
    }
    return tokenRef.current;
  }, []);

  const resetCaptcha = useCallback(() => {
    if (widgetRef.current) window.turnstile?.reset(widgetRef.current);
    updateToken(null);
  }, [updateToken]);

  return { captchaToken, takeCaptchaToken, resetCaptcha };
}
