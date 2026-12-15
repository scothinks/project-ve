import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("the onboarding assessment uses a desktop column instead of the phone-width shell", () => {
  const page = read("app/onboarding/assessment/page.tsx");
  assert.doesNotMatch(page, /learner-compact-shell/);
  assert.match(page, /mobile-shell values-assessment-shell/);

  const css = read("app/globals.css");
  assert.match(css, /@media \(min-width: 768px\) \{\s*\.mobile-shell\.values-assessment-shell \{\s*width: min\(100%, 44rem\);/);
  assert.match(css, /@media \(min-width: 768px\) and \(max-height: 800px\)/);
});

test("the default assessment card is about 640px wide with one answer column", () => {
  const flow = read("components/onboarding/ValuesAssessmentFlow.tsx");
  assert.match(flow, /values-assessment-flow--default mx-auto max-w-\[40rem\]/);
  assert.match(flow, /values-assessment-flow__choices mt-6 space-y-3/);
  assert.doesNotMatch(flow, /values-assessment-flow__choices[^"]*grid-cols/);
});
