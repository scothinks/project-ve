import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderTemplate, templatePath, templates } from "../../scripts/build-auth-email-templates.mjs";

const supabaseKeys = ["confirmation", "invite", "magic_link", "recovery", "email_change", "reauthentication"];

test("every Supabase auth email has exactly one generated template", () => {
  assert.deepEqual(templates.map((template) => template.key).sort(), [...supabaseKeys].sort());
});

for (const template of templates) {
  test(`${template.key}: committed file matches the generator`, () => {
    assert.equal(readFileSync(templatePath(template), "utf8"), renderTemplate(template));
  });

  test(`${template.key}: carries the right Supabase variables and safe links`, () => {
    const html = renderTemplate(template);
    assert.match(template.subject, /\S/);
    assert.ok(!/\{\{[^}]*\}\}/.test(template.subject), "subjects stay plain text");
    assert.ok(html.includes("<html lang=\"en\""));
    assert.ok(html.includes(template.preheader));
    assert.ok(!/<script/i.test(html), "no scripts in email");
    assert.ok(Buffer.byteLength(html) < 100_000, "stay below Gmail clipping");

    if (template.action) {
      // The button and the plain-text fallback both use the Supabase link, so the
      // existing /auth/callback code exchange is unchanged.
      assert.equal(template.action.url, "{{ .ConfirmationURL }}");
      assert.equal(html.split('href="{{ .ConfirmationURL }}"').length - 1, 2);
      assert.ok(!html.includes("{{ .Token }}"), "link emails do not expose the code");
    } else {
      assert.ok(html.includes("{{ .Token }}"));
      assert.ok(!html.includes("{{ .ConfirmationURL }}"));
    }

    if (template.key === "email_change") assert.ok(html.includes("{{ .NewEmail }}"));

    const hrefs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
    for (const href of hrefs) {
      assert.ok(href.startsWith("{{ .SiteURL }}") || href === "{{ .ConfirmationURL }}", `unexpected link ${href}`);
    }
  });
}
