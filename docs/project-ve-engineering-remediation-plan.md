# Project Ve Engineering Remediation Plan

## Production deployment status, 2026-12-15

Vercel production (`project-ve.vercel.app`) serves `22c9929`, the merge of
PR #147, deployed automatically on 2026-12-15 (`dpl_8TikedmyFJAqgihkxBEwvgyhSzVB`,
READY). PR #147 added no migrations. It makes Supabase CAPTCHA enforceable behind
`NEXT_PUBLIC_SUPABASE_AUTH_CAPTCHA` (#143), adds baseline security headers and a
report-only CSP (#145), and production now also sets
`NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Before it, `a69a1b9` (PR #146) added the
branded auth email templates, hosted qualification tooling and release
documentation, with no application runtime code. The baseline below is otherwise
unchanged from `d9c008e`, the merge of PR #142, deployed
automatically on 2026-09-12. The rollback candidate is `a69a1b9`
(`dpl_C8bQfZLs4FAQW3m9LXPwe4vzGFXb`). No runtime errors were recorded in the seven days before this check.
The application changes below that were described as "awaiting app rollout" or
"not deployed" are therefore live: background sample XP, the welcome reward card,
connected identity entry, the outline action hierarchy, safe pricing diagnostics
and Reward Economy A–H. No runtime flag changed. The guided-guidance flag and the
AI authoring pilot remain off unless separately activated.

This deployment was not preceded by a recorded hosted release authorisation.
Remaining hosted checks: auth/environment configuration,
immutable asset retention, rollback evidence, signed-in pricing confirmation,
and the account-based hosted smoke (#62). The #61 release record
([evidence](evidence/release/d9c008e-release-record-2026-12-15.md)) pins the
revision and migration manifest, finds no declared-schema drift, and records the
app-only rollback plan to `fcb375f`. The owner accepted `d9c008e` as the release
on 2026-12-15 and #61 is closed. Live-release checks (run 49439768134) confirmed
production environment variables, live pages and assets, and a retained rollback
target. They also found that hosted Supabase CAPTCHA is off, contrary to
`docs/auth-security.md` (#143: enabling it needs an app change first); that
production has no custom SMTP, so public signups likely cannot confirm (#144);
and auth/header hardening gaps (#145).
Hosted qualification run 49433519885 against `d9c008e` passed: release readiness
(9/9), hosted migration ledger and recovery boundary, deployment identity,
runtime protection, worker denial and the read-only media smoke (16 versions and
objects reconciled, private buckets, public URLs denied). Pilot measurements
remain an optional follow-up before enabling the AI pilot. Tracking is in
#102 (identity release), #61/#62 (release ledger and hosted smoke) and #63/#71
(AI pilot). Implementation issues #91, #96–#101 and #116–#123 are closed with
evidence. P2 remains closed pending #66.

## Background sample XP, 2026-09-12

The user authorised the hosted welcome migration and replacing the saving screen
with background awards. Production now has `20260912150000` and `20260912160000`;
the claim RPC is exposed and a final linked dry run reports no pending migrations.
All confirmed accounts remain eligible for 10 XP once per fixed sample topic.
New awards use the existing ledger and preference-aware notifications.

The application follow-up is locally implemented and qualified, awaiting app
rollout. Login/signup retain their normal destinations, including assessment and
organisation context. Pending claims retry through a separate POST without a
saving screen, assessment refresh or XP-triggered push-permission prompt. Receipt
acknowledgements preserve newer work and ledger replay remains idempotent.
Local production browser checks pass all five welcome/auth cases; 50 database
files pass 1,469 assertions. See [background award evidence](evidence/theme-adoption/entry-integration.md#background-sample-xp-and-hosted-migration-follow-up).


## Welcome reward card hierarchy, 2026-09-12

The welcome reward card now leads with the learning accomplishment, followed by
one earned-XP chip, the revised rewards sentence, save action and existing
30-day fine print. Duplicate XP totals and account explanation are removed.
Desktop copy stays on one line at 16px; mobile wraps naturally. Repeat-award behavior remains intact; the background follow-up above supersedes
the earlier save destinations. Local production
build, focused browser journey and visual checks pass; this follow-up has not
been deployed. See [validation evidence](evidence/theme-adoption/entry-integration.md#welcome-reward-card-hierarchy-follow-up).

## Identity and connected entry, 2026-09-12

The user approved the final identity direction and 251-string welcome/account
copy, then explicitly authorised connecting the journey to real authentication
and XP before CI, commit and push. This supersedes the earlier standalone-only
scope and the temporary no-CI/no-commit cadence.

The root now always presents the approved lesson → quiz → XP → account journey.
The account switch uses the reference's horizontal desktop and vertical mobile
circle transition. Login, signup, confirmation, recovery and organisation return
paths use existing auth services. Signed guest receipts are graded on the server;
an explicit POST claims fixed, lifetime-idempotent sample awards through the
existing XP ledger for a confirmed account. Rendering remains read-only.

Shared identity B0–B6 and the later visual corrections are included. The static
scroll-craft prototype is retained as design evidence, separately from the
connected React application. [Current implementation and qualification evidence](evidence/theme-adoption/entry-integration.md)
records the checks and release limits. Earlier B6 evidence remains historical
and applies only to its recorded source. The welcome migrations are now applied as recorded above. Auth provider
configuration and application deployment remain separate release checks. Closed P0/P1/P1.5 architecture and the P2 boundary are unchanged.

## Outline action hierarchy, 2026-09-08

The guided outline groups Save / Refine - credits / Generate course - credits
in a desktop row with full-width mobile stacking, and separates recovery/deletion
into one secondary row. Existing price acceptance, save, recovery and deletion
boundaries are preserved. Eight affected production browser journeys, typecheck,
lint and 41 guardrails pass locally; deployment is pending. See the
[action hierarchy evidence](ai-course-guided-journey.md#outline-action-hierarchy-2026-09-08).

## Course pricing incident, 2026-09-08

The missing pricing RPC was confirmed on linked ProjectVE. With explicit user
approval, the guidance allowance and price preview migrations were applied.
The remote database is up to date; hosted tariff and ACL checks pass and REST
recognizes the pricing function. Signed-in browser confirmation remains pending.
Safe diagnostic logging is locally validated but not deployed. See the [investigation and validation
record](ai-course-guided-journey.md#pricing-503-investigation-2026-09-08).

## Guided AI course creation, 2026-09-07

The approved four-block follow-up implements idea/audience discovery, read-only
upfront pricing, and a guided outline → draft → editorial-review workspace.
The included guidance path has bounded, serialized allowance accounting and stays
disabled by default pending its funding decision. Existing generation charges,
tenant authorization, checkpoints, explicit saves and publication boundaries remain.
See [technical evidence and release limits](ai-course-guided-journey.md) and
[the approved plan](ai-course-journey-improvement-plan.md). Tracking stays in
AI Authoring #104–#107; this work does not open engineering P2 or authorize deployment.
The follow-up closes learner-description loss on topic changes and editing of
reopened outline requests. A reconstructed pre-change authoring baseline now
records the original source; application-wide identity #96–#99 remains separate.

## AI authoring Phase 6, reconciled 2026-09-07

Phase 6 implementation and local validation are complete. The successful
[hosted qualification run 34071919696](https://github.com/scothinks/project-ve/actions/runs/34071919696)
qualifies revision `292e65a8f7784df31591e94abe65fec47ddd23b6`, including protected
runtime access, worker denial, migration/ACL parity and read-only media checks.
The previously cited run 34069618360 failed and is superseded. See
[Phase 6 evidence](ai-authoring-phase-6.md) for the exact deployment and artifacts.
Representative paid text/image runs, measured streaming/reconciliation and output
review remain pilot follow-ups; the practical staging qualification does not
claim those checks or qualify the new guided journey. Scheduler frequency for
wider unattended rollout and forward replay when a suitable snapshot exists remain
follow-ups, rather than evidence that the practical staging checks failed.

## AI authoring Phase 5, 2026-09-06

Review and legacy cutover are implemented and locally validated. Exact, auditable
brief mapping preserves selected assets, approvals and published snapshots;
ambiguous briefs require an explicit destination. Earlier queued media requests
require Continue or Cancel with existing credit accounting, while active work
keeps its worker compatibility. Legacy drafts use explicit Review and Publish
without inline-media quotas. Cover and attached-asset protections remain.
The settings media grid and obsolete bulk-media actions are retired; resolution
links lead to current controls. See [Phase 5 evidence](ai-authoring-phase-5.md).
Phase 6 release hardening is now authorized; hosted activation and capped
real-output qualification remain release gates. Closed P1.5 architecture and the engineering P2 boundary are unchanged.

## AI authoring Phase 4, 2026-09-06

Contextual individual images are implemented and locally validated: explicit
style/brief and cost acceptance, durable private versions, retained recovery,
Generated/Unused discovery and atomic Use image. Course defaults and block
style overrides persist without charging; existing leases, metering, registry
permissions, cover requirements and discretionary inline media remain enforced.
See [Phase 4 evidence](ai-authoring-phase-4.md) for migrations and exact validation.
Hosted activation and capped real-output qualification remain separate release
gates. Phase 5 was subsequently completed locally; Phase 6 is now authorized; see the current evidence above; the closed P1.5 architecture and engineering P2
boundary are unchanged.

## AI authoring Phase 3, 2026-09-06

Editable course outlines, separately quoted staged lesson drafting and retained
partial recovery are implemented. Authors choose quiz scope, explicitly save the
course, resolve artwork requirements in Review and approve/publish separately.
Generation uses audience/outcome/progression guidance and bounded prior teaching
context to support intentional compositions with the existing structured blocks.
Optional inline media remains discretionary; cover and attached-asset security
checks remain enforced. The shared job, credit, lease and atomic receipt boundaries
are preserved. Implementation and local validation are complete; see
[Phase 3 evidence](ai-authoring-phase-3.md).

This bounded product extension does not reopen engineering P2 or the closed P1.5
architecture. Phases 4–6, hosted activation and paid model-quality evaluation remain
outside this implementation.


## AI authoring Phase 2, 2026-09-06

Quiz and additional-lesson assistance are implemented with separately quoted,
retained candidates and explicit selection/application. The shared job, lease,
credit and receipt boundaries remain authoritative. Local closure evidence is
recorded in [Phase 2 evidence](ai-authoring-phase-2.md).

The user confirmed inline media is entirely discretionary: missing image/audio/
video blocks and legacy required inline seeds no longer gate review or publishing.
Existing cover requirements and attached-asset ownership, placement and revocation
checks remain. This bounded authoring extension does not open engineering P2 or
change the closed P1.5 architecture. Hosted activation is still pending.

## AI page assistant boundary, 2026-09-06

The bounded Phase 1 extension is locally closed. Assistant quotes snapshot
lesson-scoped teaching excerpts in a revision-locked, set-wise read; context stays
private to the worker. One accepted provider request returns a page recommendation
and draft, or a no-page quiz-review recommendation. Existing reservations, leases,
recovery and revision-checked application remain authoritative. Prepare/apply
RPCs reject no-page recommendations. No rendering writes, new public grants,
shared identity caches or P2 work were introduced.

See [Phase 1 closure and rollout evidence](ai-authoring-phase-1.md). The final
production build and three browser scenarios, 197 unit tests, 26 guardrails and
180 focused database assertions pass. Hosted rollout remains pending.

## Organisation media and permitted Platform Catalog assets, 2026-09-05

The user authorised the reviewed media plan in `docs/org-media-platform-library-plan.md`.
The local implementation adds organisation-owned reusable media, explicitly
permitted platform stock, immutable versions and saved-placement authorisations.
Org-to-org media sharing remains unavailable. Private upload/delivery paths and
owner/admin controls preserve published references during withdrawal and flag
revoked media for replacement.

This is a bounded product extension with a cross-cutting ownership/storage
migration. The user reports migrations through `20260905180000` pushed.
The [regression report](media-release-evidence-2026-09-05.md) records the earlier
1,078 database assertions, 171 unit tests, repository contracts and local gates.
The subsequent [cutover report](media-cutover-evidence-2026-09-05.md) records the
completed linked-database privacy cutover against the local Project VE app on
port 3001: zero public media buckets, all 16 legacy public URLs denied, all 16
stored files retained, and all 16 anonymous app delivery decisions preserved.
Thirteen historical `metadata.previousUrl` values were preserved as bucket/path
provenance before the unmodified closure guard passed. No new rights approvals,
object deletions, schema changes, database resets or P2 work were performed.

The shared video frame and empty video blocks are now 16:9. Three production
browser cases pass, including reader/preview/editor dimensions at desktop and
mobile widths, playback, seeking and revocation. Typecheck, lint and 20 guardrails
also pass on the exact source/build recorded in the cutover report. Removing an
org’s stock permission still follows ordinary withdrawal for saved placements.

Hosted app deployment, migration-ledger parity, forward replay against a target
snapshot, private-registry/reference reconciliation and every CDN edge remain
outside the evidence captured here. Bucket closure is complete; full hosted
production readiness is not claimed.


## Admin router development follow-up, 2026-09-05

The media picker now uses the current `AdminDrawer` implementation. The browser
regression test covers opening, closing, reopening and retention of unsaved editor
state. The publication test follows the current “More lesson actions” revert menu.
Local browser builds continue to use `.next-e2e`, isolated from the running dev
server's `.next`. The earlier exact `initialTree is not iterable` stale-tab error
was not reproduced; the former parallel-route picker and its pathname lifecycle
are no longer the current implementation.

## Lesson draft/publication cutover, 2026-09-05

`LESSON-DRAFT-PUBLISH-001` now includes both the database prerequisites and
application cutover in `docs/lesson-draft-publish-spec.md`. Learners read published
lesson metadata and content through tenant-scoped views; raw drafts remain
editor-only. Durable page identities preserve ordinary and programme completion
history when draft pages are deleted. Completion, quiz policy and mission readers
use the published page set; historical pages do not inflate current completion.

The builder saves its full draft in one transaction. Revision-checked save,
publish and revert reject stale tabs with HTTP 409. Canonical saved values are
reconciled without discarding edits made during an in-flight save. Admin previews
remain draft previews; quiz content and tags retain their separate lifecycle.

Local gates: 40 database files / 946 assertions, 163 unit tests, 17 guardrails,
demo/live/publication repository contracts, quiz XP concurrency, economic
integrity, and the focused publication Playwright workflow. Type parity,
typecheck, lint and production build pass. The existing database, repository,
guardrail and browser CI commands include the new coverage. The only full-tree
whitespace finding is the pre-existing trailing blank line in
`features/learning/admin/planner-commands.ts:450`.

The user reported deploying the original `20260904100000` snapshot migration.
The `20260904110000` published-read boundary and `20260904120000` atomic-builder
migrations are applied locally; deploy them with the matching application as a
coordinated release. Hosted rollout/smoke checks remain pending. No P2 work or
local database reset was performed.

## Purpose

This plan converts the engineering audit of Project Ve into an implementation backlog.

The objective is **not to rewrite Project Ve**.

The objective is to:

1. close confirmed security and integrity vulnerabilities;
2. establish trustworthy database and application boundaries;
3. introduce automated enforcement of those boundaries;
4. simplify architecture around explicit domain use cases;
5. improve reliability, observability, testability and maintainability;
6. preserve existing product behavior unless a ticket explicitly changes it.

The current application contains substantial working functionality. Refactoring must therefore be incremental and migration-safe.

## Narrow XP settings extension, 2026-08-30

`HOTFIX-P15C-XP-SETTINGS-001` closes the silent organisation XP-settings write
failure without weakening the global `xp_settings` RLS boundary. Real
organisations now store the two supported values as validated
`organization_entitlement_overrides`; the Platform Catalog owns the existing
global singleton as the fallback for catalog content and organisations without
an override. Scoped read/save RPCs enforce owner/admin authorization, other
workspace staff receive read-only effective values, and rejected writes are
surfaced by the server-rendered settings page.

Quiz attempt creation, quiz-answer issuance and organisation manual XP grants
resolve limits from trusted XP-account/organisation context. Focused pgTAP
covers tenant isolation, catalog fallback, role-dependent access, effective
quiz caps and manual-grant caps. Final validation passed a clean migration
replay, 36 files / 785 pgTAP assertions, the 30-assertion focused suite,
quiz-XP concurrency, economic integrity, 13 guardrail tests, 158 unit tests,
typecheck, lint and the production build.

## Narrow Platform Catalog boundary closure, 2026-08-30

`HOTFIX-P15F-CATALOG-BOUNDARY-001` removes remaining global-admin-only checks
from platform-owned CMS/LMS operations while preserving the existing tenant
boundary. Platform Catalog roles are accepted only when the target reward,
course tree, mission/proof, assessment, value tag, campaign reward, or XP
account is platform-owned. Organisation mutations still require the owning
organisation role; Platform Admin retains cross-scope oversight.

The implementation adds resource-scoped security-definer predicates, focused
RLS policies, an audited platform Points control surface, a scoped mission
publish notification primitive, and one set-wise campaign status operation.
The latter deliberately updates only `organization_id is null` rewards for a
Catalog caller, avoiding both a query loop and cross-tenant writes. Final local
validation passed a clean migration replay, the 31-assertion focused suite, all
37 database files / 816 assertions, 158 unit tests, 13 guardrail tests, the
focused 3-test browser suite, database-type parity, quiz-XP concurrency,
economic integrity, typecheck, lint and the production build.

## Platform Catalog invitation email ACL hotfix, 2026-08-31

`HOTFIX-P15F-CATALOG-INVITE-ACL-001` closes the deployed
`/admin/catalog-people` 500 that occurred once an invitation row existed. The
public invitation read predicate and invitation response RPC no longer invoke
the revoked `private.authenticated_user_email()` helper. They compare against
the normalized email in the signed caller JWT inside their existing
security-definer boundaries; the private helper remains unavailable to API
roles and no RLS, table or function grant was broadened.

The original function repair was not sufficient on the linked hosted project:
schema inspection after the recurring error found that its invitation SELECT
policy still contained the legacy inline private-helper call. Forward migration
`20260901010000_platform_catalog_invitation_policy_acl_fix.sql` rebinds that
policy to the repaired public read boundary and requests a PostgREST schema
reload without changing any grant. The migration was applied to the linked
hosted project after a one-migration dry run; a post-deploy public-schema dump
confirmed the policy calls only the public read boundary and contained no
reference to `authenticated_user_email`.

The forward migrations are covered by a 12-assertion pgTAP contract for policy
shape, manager reads, email-only invitee reads and acceptance, outsider denial,
membership creation, audit logging and private-helper denial. Final validation passed a
clean migration replay, all 38 database files / 833 assertions, the existing
31-assertion Catalog boundary suite, 13 guardrail tests, typecheck, lint, and an
isolated production build plus the focused 3-test Catalog/organisation browser
suite with a real pending Catalog invitation.

## Organisation invitation email ACL completion, 2026-08-31

`HOTFIX-P15F-ORG-INVITE-ACL-001` closes the remaining public-function
dependencies on `private.authenticated_user_email()`. Organisation invitation
RLS, the pending-invitation read model and invitation responses now compare
against the normalized email in the signed caller JWT. Their search paths are
limited to `public`; the private helper remains revoked from API roles and no
table, RLS or RPC grant was broadened.

Migration `20260831110000_organization_invitation_email_acl_fix.sql` was applied
to the linked hosted project after a one-migration dry run. Post-deploy function
inspection confirmed the organisation boundaries no longer referenced the
private helper and that its private ACL remained closed. A later complete
schema export exposed a separate legacy reference in the Platform Catalog
invitation policy, addressed by `HOTFIX-P15F-CATALOG-INVITE-ACL-001`. Local
validation passed a clean migration replay,
the expanded 26-assertion organisation invitation suite, the 12-assertion
Platform Catalog invitation suite and all 38 database files / 833 assertions.

---

# 0. CODEX EXECUTION RULES

These rules apply to every ticket below.

## 0.1 Do not rewrite migration history

Existing files under:

```text
supabase/migrations/
```

represent historical database state.

Do not modify historical migrations to implement these fixes.

Create **new forward migrations** for all database changes.

Historical migration files mentioned below are references showing where the problematic behavior originated.

---

## 0.2 Work in priority order

Implementation order:

```text
P0 security/integrity
    ↓
P1 architecture/reliability
    ↓
P2 sophistication/cleanup
```

Do not begin large structural refactors while P0 attack paths remain open.

---

## 0.3 One invariant per ticket

Each ticket should result in an independently verifiable architectural improvement.

Avoid combining unrelated cleanup into a large "refactor" PR.

---

## 0.4 Every security fix requires a regression test

Do not consider a vulnerability fixed because the normal UI can no longer reach it.

Tests must attempt the operation using:

```text
anonymous role
authenticated learner
authenticated admin
service role
```

where relevant.

The database must enforce the boundary.

---

## 0.5 Treat the browser as hostile

Never rely on:

```text
React hiding something
Next.js not exposing a button
TypeScript types
server-side rendering
application code choosing not to call an RPC
```

as authorization.

Anything reachable through Supabase must be secure when called directly.

---

## 0.6 Authoritative state must be server-controlled

Clients must not directly determine:

* XP amounts
* reward effects
* inventory mutations
* answer correctness
* quiz snapshots
* administrative state
* system-wide notifications
* privileged workflow transitions

The client submits intent.

The authoritative application/database layer determines the resulting state.

---

## 0.7 Completion report required for every ticket

After implementing a ticket, report:

```text
Ticket:
Files changed:
Migration(s):
Architecture change:
Tests added:
Commands run:
Compatibility concerns:
Known follow-ups:
```

Run at minimum:

```bash
npm run typecheck
npm run lint
npm run build
```

Once the testing tickets land, also run the relevant DB/unit/integration/E2E suites.

---

# 1. TARGET ARCHITECTURE

Project Ve should progressively move toward:

```text
┌─────────────────────────────────────────┐
│ Next.js UI / Routes / Server Actions    │
│ Transport + presentation only           │
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ Application Use Cases                   │
│                                         │
│ StartQuiz                               │
│ AnswerQuizQuestion                      │
│ RedeemReward                            │
│ CompleteLessonPage                      │
│ PublishCourse                           │
│ GrantAdminXp                            │
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ Domain                                  │
│                                         │
│ XP rules                                │
│ eligibility                             │
│ state transitions                       │
│ scoring                                 │
│ reward rules                            │
│ recommendation rules                    │
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ Typed Repositories / Supabase Adapters  │
└───────────────────┬─────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────┐
│ PostgreSQL                              │
│                                         │
│ RLS                                     │
│ Public use-case RPCs                    │
│ Admin-authorized RPCs                   │
│ Service-only operations                 │
│ Private implementation helpers          │
│ Transactional invariants                │
└─────────────────────────────────────────┘
```

A key architectural distinction:

```text
BAD PUBLIC RPC

increment_profile_xp(user_id, amount)
```

versus:

```text
GOOD PUBLIC USE CASE

answer_quiz_question(attempt_id, question_id, selected_options)
redeem_reward(reward_id)
```

The first exposes an implementation primitive.

The second exposes an authorized business operation.

---

# P0: SECURITY AND ECONOMIC INTEGRITY

These tickets are release blockers for any expansion of XP, rewards, vouchers, perks or other economically meaningful functionality.

---

# VE-SEC-001

## Establish default-deny RPC security

**Priority:** P0

### Problem

Project Ve has a large `SECURITY DEFINER` surface.

The audit identified approximately 114 public functions, with roughly 99 using `SECURITY DEFINER`.

Several implementation helpers and administrative functions are executable by `authenticated` despite lacking appropriate authorization checks.

Some older functions also do not explicitly revoke PostgreSQL's default `PUBLIC` execute privilege.

### Confirmed affected functions

At minimum audit and remediate:

```text
public.increment_profile_xp
public.apply_native_reward_effect

public.admin_reset_ai_course_tree
public.admin_reset_ai_course_media

public.queue_user_notification
public.queue_push_deliveries_for_notification
public.queue_broadcast_notification
public.generate_continue_learning_reminders

public.find_existing_reward_inventory_values
public.admin_reward_assignment_counts
public.admin_perk_prize_assignment_counts

public.refresh_reward_item_inventory_counts
```

Historical definitions include:

```text
supabase/migrations/20260512201000_increment_profile_xp.sql
supabase/migrations/20260518093000_low_xp_perk_bundles.sql
supabase/migrations/20260522110000_ai_learning_workflow.sql
supabase/migrations/20260525235500_remove_automatic_stale_media_state.sql
supabase/migrations/20260524211759_notification_push_delivery_and_events.sql
supabase/migrations/20260524224500_notification_reminders_and_broadcasts.sql
supabase/migrations/20260514103000_inventory_batches.sql
supabase/migrations/20260518223000_perk_prize_inventory_allocations.sql
supabase/migrations/20260513212000_inventory_release_windows.sql
```

### Required architecture

Create an explicit classification for every exposed RPC:

```text
PUBLIC_ANON
PUBLIC_AUTHENTICATED_SELF
ADMIN_AUTHENTICATED
SERVICE_ROLE_ONLY
INTERNAL_HELPER
TRIGGER_ONLY
```

Create:

```text
docs/database-rpc-security.md
```

containing:

```text
function
classification
intended callers
authorization rule
roles with EXECUTE
```

For every function:

1. explicitly revoke inappropriate `PUBLIC`, `anon` and `authenticated` execution;
2. grant only required roles;
3. require authorization inside privileged `SECURITY DEFINER` functions;
4. move implementation helpers to a non-client-facing/private schema where practical.

For admin-callable functions:

```sql
if auth.uid() is null or not public.current_user_is_admin() then
  raise exception 'Admin access required.';
end if;
```

For service-only functions:

```text
PUBLIC: no execute
anon: no execute
authenticated: no execute
service_role: execute
```

### Important

Do not blindly revoke everything and hope the application survives.

Inventory all function callers before changing privileges.

### Acceptance tests

Automated DB tests must prove:

* learner cannot execute `increment_profile_xp`;
* learner cannot execute `apply_native_reward_effect`;
* learner cannot execute either AI reset RPC;
* learner cannot execute inventory admin/count functions;
* learner cannot execute reminder/broadcast operational RPCs;
* admin can execute intended admin RPCs;
* service role can execute intended operational RPCs;
* legitimate learner use-case RPCs still work;
* no unclassified `SECURITY DEFINER` function remains.

Add a test that queries PostgreSQL ACL metadata and fails if a new `SECURITY DEFINER` function is introduced without an approved privilege classification.

---

# VE-QUIZ-001

## Remove quiz answer keys from learner-readable data

**Priority:** P0

### Problem

Published quiz content currently exposes answer information through learner-readable tables.

Affected definitions:

```text
supabase/migrations/20260512170000_product_model.sql
supabase/migrations/20260514152000_learning_catalog_read_policies.sql
```

Affected application code:

```text
lib/supabase-learning.ts
  loadMappedPublishedCourses()

lib/lessons.ts
  getPublicQuiz()
```

Current learner-facing database reads include:

```text
quiz_questions.explanation
quiz_options.is_correct
```

The React/application layer later removes these properties through `getPublicQuiz()`, but a learner can query Supabase directly.

### Required architecture

Answer keys must have a separate authorization boundary.

Preferred model:

```text
quiz_questions
  learner-readable question content

quiz_options
  learner-readable option content

private.quiz_answer_keys
  question_id
  correct_option_ids
  explanation
```

Alternative implementation is acceptable if it provides equivalent database-level isolation.

The learner must not be able to retrieve:

```text
correct option IDs
is_correct
answer explanation
grading rules that disclose the answer
```

before answering.

Admin authoring must still support setting and reviewing the correct answer.

### Application changes

Update:

```text
lib/supabase-learning.ts
lib/lessons.ts
admin quiz authoring code
AI quiz materialization code
quiz grading RPCs
```

so learner course loading no longer requires answer-key data.

### Acceptance tests

As authenticated learner:

```text
SELECT correct answer information
```

must be impossible.

Verify:

* `quiz_options.is_correct` is no longer learner-readable;
* explanations that reveal answers are not learner-readable before grading;
* learner catalog/API payloads contain no answer-key properties;
* admin can still create/edit correct answers;
* grading still identifies correct selections;
* post-answer feedback can return explanation only when product rules permit it.

Add a regression test that recursively inspects the learner quiz payload and fails if:

```text
is_correct
correctOptionIds
answer key
pre-answer explanation
```

is present.

---

# VE-QUIZ-002

## Make quiz attempts server-authoritative and atomic

**Priority:** P0

### Problem

Learners currently have INSERT policies for:

```text
quiz_attempts
quiz_attempt_questions
```

Historical policy:

```text
supabase/migrations/20260512193000_seed_quizzes_and_answer_rpc.sql
```

Application code currently constructs authoritative attempt snapshots in:

```text
lib/supabase-quiz.ts
```

including:

```text
question_snapshot
options_snapshot
xp
```

The database then later trusts `quiz_attempt_questions.xp`.

This means an authenticated caller can potentially create a forged attempt snapshot containing attacker-controlled XP.

### Required architecture

Remove direct learner INSERT access to authoritative quiz attempt tables.

Introduce a transactional use-case RPC:

```text
start_quiz_attempt(p_quiz_id or p_lesson_id)
```

The RPC must:

1. derive `auth.uid()`;
2. verify quiz eligibility;
3. calculate earning/retry mode;
4. calculate daily XP availability;
5. choose questions;
6. obtain XP from canonical quiz configuration;
7. create the attempt;
8. create the attempt-question snapshot;
9. return a sanitized quiz payload.

The caller must never provide:

```text
user_id
question XP
correct options
canonical question configuration
attempt mode without validation
```

The existing answer RPC must validate against server-created attempt data only.

### Database invariants

Learner cannot directly:

```text
INSERT quiz_attempts
INSERT quiz_attempt_questions
UPDATE quiz_attempt_questions.xp
```

Attempt creation and question snapshot creation must occur in one transaction.

If any part fails, no partial attempt remains.

### Acceptance tests

* direct learner INSERT into `quiz_attempts` fails;
* direct learner INSERT into `quiz_attempt_questions` fails;
* caller cannot specify XP;
* caller cannot specify another user;
* caller cannot substitute arbitrary questions;
* failure halfway through attempt creation leaves no partial rows;
* valid quiz start returns sanitized questions;
* duplicate/concurrent attempts respect retry rules;
* concurrent answers cannot bypass the daily XP cap;
* forged HTTP/Supabase requests cannot increase XP beyond canonical quiz values.

---

# VE-XP-001

## Make XP ledger-owned and remove direct XP mutation primitives

**Priority:** P0

### Problem

`increment_profile_xp` permits caller-supplied:

```text
user_id
amount
```

without authorization.

`apply_native_reward_effect` similarly accepts trusted reward-effect data that should never originate from an untrusted caller.

Affected historical files:

```text
supabase/migrations/20260512201000_increment_profile_xp.sql
supabase/migrations/20260518093000_low_xp_perk_bundles.sql
```

Other XP mutation logic exists across:

```text
quiz RPCs
mission rewards
reward redemption
admin XP grants
referrals
perk bundles
```

### Required architecture

Define:

```text
xp_transactions
```

as the canonical financial-style ledger.

`profiles.xp_balance_cached` should be a cache/materialized balance, not an independently trusted source of truth.

Externally callable functions should represent authorized use cases:

```text
answer_quiz_question(...)
complete_mission(...)
redeem_reward(...)
redeem_perk_bundle(...)
admin_grant_user_xp(...)
```

Internal balance posting should be encapsulated in something conceptually equivalent to:

```text
private.post_xp_transaction(...)
```

It must not be executable by client roles.

Each XP transaction should contain enough data for auditability:

```text
user_id
direction
amount
source_type
source_id
idempotency/dedupe key where applicable
metadata
created_at
```

### Requirements

Remove client execution permission from:

```text
increment_profile_xp
apply_native_reward_effect
```

Audit every direct mutation of:

```text
profiles.xp
profiles.xp_balance_cached
```

and route domain XP changes through a canonical posting mechanism.

Do not break the existing administrative XP grant workflow.

### Acceptance tests

* learner cannot call generic XP mutation primitives;
* learner cannot choose XP amount;
* quiz XP produces one ledger transaction;
* duplicate quiz/reward events cannot double-credit;
* redemption debits and inventory mutation are atomic;
* rollback leaves XP and inventory unchanged if redemption fails;
* cached balance equals canonical ledger balance after all tested flows;
* admin grants remain auditable;
* concurrency tests do not permit double spending.

---

# VE-NOTIF-001

## Secure notification creation and broadcasting

**Priority:** P0

### Problem

Current `SECURITY DEFINER` functions include:

```text
queue_user_notification(...)
queue_broadcast_notification(...)
generate_continue_learning_reminders()
```

Affected files:

```text
supabase/migrations/20260524205743_notification_preference_controls.sql
supabase/migrations/20260524211759_notification_push_delivery_and_events.sql
supabase/migrations/20260524224500_notification_reminders_and_broadcasts.sql
```

A normal authenticated user must not be able to send arbitrary notifications to another learner or broadcast to the entire user base.

### Required architecture

Separate notification primitives from notification use cases.

Internal:

```text
private.queue_user_notification(...)
private.queue_push_delivery(...)
```

System/service operation:

```text
generate_continue_learning_reminders()
```

Admin operation, only if the product requires it:

```text
admin_broadcast_notification(...)
```

Domain functions such as reward or mission completion may call internal notification primitives as trusted database code.

### Current caller to preserve

```text
app/api/notifications/dispatch/route.ts
```

currently invokes:

```text
generate_continue_learning_reminders
```

through an admin/service Supabase client.

### Acceptance tests

* learner cannot queue a notification to themselves using arbitrary content;
* learner cannot queue a notification to another user;
* learner cannot broadcast;
* learner cannot manually run global reminder generation;
* service role can run reminder generation;
* valid reward/mission/referral flows still generate notifications;
* admin broadcasting, if retained, explicitly verifies admin role;
* notification deduplication remains functional.

---

# P1: RELIABILITY, TESTABILITY AND MAINTAINABILITY

---

# VE-AUTH-001

## Make fraud and signup controls fail closed

**Priority:** P1

### Problem

Affected:

```text
lib/auth-risk.ts
lib/oauth-signup-proof.ts
app/api/auth/signup/route.ts

supabase/migrations/20260513130000_profile_management.sql
supabase/migrations/20260513120000_risk_events_and_signup_controls.sql
```

Current production-risk fallbacks include:

```text
project-ve-local-risk-salt
project-ve-local-oauth-proof-secret
```

and:

```ts
if (!TURNSTILE_SECRET_KEY) {
  return true;
}
```

The profile trigger also interprets:

```text
raw_user_meta_data.captcha_passed
```

as trusted risk information even though user metadata is not an appropriate authorization boundary.

### Required architecture

Create centralized environment validation.

In production, application startup must fail if required security secrets are missing.

At minimum validate:

```text
TURNSTILE_SECRET_KEY
FRAUD_HASH_SALT
OAuth proof secret if kept separate
Supabase configuration
```

Development-only fallback behavior may exist but must be impossible when:

```text
NODE_ENV=production
```

Do not use client-settable user metadata as proof of successful anti-abuse verification.

Where Supabase Auth CAPTCHA enforcement is part of the architecture:

* pass CAPTCHA through the Auth-supported flow;
* document required Supabase dashboard configuration;
* ensure direct Auth API signup cannot bypass protection.

### Acceptance tests

* production with missing Turnstile secret refuses insecure startup/operation;
* production with missing fraud salt refuses insecure startup/operation;
* development mode remains usable;
* forged `captcha_passed=true` metadata does not confer trust;
* direct signup path cannot bypass the intended CAPTCHA control;
* OAuth proof rejects tampering, expiry and mismatched context.

---

# VE-TEST-001

## Introduce automated test and CI infrastructure

**Priority:** P1, begin during P0 remediation

### Current state

Repository currently contains:

```text
0 automated test/spec files
0 CI workflow files
```

`package.json` currently provides:

```text
build
lint
typecheck
```

only.

### Required architecture

Add:

```text
DB authorization/invariant tests
domain unit tests
API integration tests
critical E2E tests
CI enforcement
```

Recommended tooling:

```text
pgTAP / Supabase database tests
Vitest
Playwright
GitHub Actions
```

Exact tools may vary if a better fit is justified.

### Required scripts

Provide consistent commands such as:

```bash
npm test
npm run test:db
npm run test:integration
npm run test:e2e
npm run ci
```

### Minimum DB security matrix

Test:

```text
anon
learner
admin
service_role
```

against sensitive tables and RPCs.

### Minimum E2E flows

1. signup/login;
2. course → lesson → page completion;
3. quiz start → answer → XP;
4. reward redemption;
5. admin content workflow.

### CI must block merge on

```text
dependency install
database reset/migration validation
DB tests
typecheck
lint
unit/integration tests
build
critical E2E tests
```

---

# VE-PROGRESS-001

## Establish one canonical lesson progress model

**Priority:** P1

### Problem

Affected:

```text
lib/progress.ts
```

Current state stores page completion in both:

```text
lesson_page_completions
lesson_progress.completed_pages
```

`markLessonPageCompletedInSupabase()` performs:

```text
insert page completion
read lesson_progress
merge array in JavaScript
write lesson_progress
```

This read-modify-write sequence is vulnerable to concurrent lost updates.

### Required architecture

Make:

```text
lesson_page_completions
```

the canonical record of page completion.

If `lesson_progress` remains, treat it as a transactional summary/cache.

Introduce a database use case:

```text
complete_lesson_page(p_lesson_id, p_page_id)
```

which atomically:

1. validates the user and page;
2. inserts/upserts completion;
3. determines lesson completion;
4. updates any retained summary;
5. returns current progress.

Remove client-side synchronization of duplicate representations.

### Acceptance tests

* duplicate completion is idempotent;
* simultaneous completion of two pages records both;
* no completion disappears due to race conditions;
* lesson completion occurs only when every required page is complete;
* old users retain progress after migration;
* course progress calculations remain correct.

---

# VE-AI-001

## Convert AI generation into durable jobs

**Priority:** P1

### Problem

Main affected file:

```text
app/admin/courses/ai-actions.ts
```

Important functions/areas:

```text
insertGeneratedLessonTree()
ai_generation_jobs writes
generateAiCourseDraftFromModel()
media generation loops
AI reset functions
```

Current server actions:

1. create an `ai_generation_jobs` row with `status=running`;
2. call the model directly;
3. perform multiple database writes sequentially.

The "job" is therefore mostly execution logging rather than a durable job processor.

Course materialization writes independently to:

```text
lessons
lesson_pages
lesson_content_blocks
quizzes
quiz_questions
quiz_options
media assets
```

without one atomic transaction.

### Required architecture

Use `ai_generation_jobs` as an actual durable queue.

State model:

```text
queued
running
completed
failed
```

Recommended additional state:

```text
attempt_count
locked_at
locked_by
heartbeat_at
available_at
failure_code
failure_detail
idempotency_key
```

Admin action should:

```text
validate request
create queued job
return job ID
```

A durable worker should:

```text
claim job atomically
generate content
validate output
materialize transactionally
mark completed
```

Worker may be implemented using the existing deployment infrastructure and cron/service endpoints. An external queue is not required unless justified.

Use an atomic claim strategy such as:

```text
FOR UPDATE SKIP LOCKED
```

or equivalent.

### Materialization

Create a transactional database command for inserting the generated course tree.

Do not write seven tables independently from TypeScript.

### Media generation

Use bounded concurrency.

Do not create an unbounded sequential request whose durability depends on one HTTP execution remaining alive.

### Acceptance tests

* admin generation request returns a queued job;
* killing worker mid-job does not permanently strand the job;
* stale leases can be recovered;
* two workers cannot execute the same job simultaneously;
* retry does not duplicate course tree records;
* invalid model output produces no partial course;
* database failure halfway through materialization rolls back everything;
* media generation retries individual failures safely;
* reset actions remain admin-only.

### Current implementation status

Initial durable course-text worker pass is implemented:

* `ai_generation_jobs` now has durable queue metadata:
  `attempt_count`, `locked_at`, `locked_by`, `heartbeat_at`, `available_at`,
  `failure_code`, `failure_detail`, `idempotency_key`, `started_at`, and
  `completed_at`;
* job status now uses `queued`, `running`, `completed`, and `failed`;
* `public.claim_ai_generation_job(...)` claims one queued or stale job with
  `FOR UPDATE SKIP LOCKED`;
* `public.materialize_ai_course_text_job(...)` transactionally inserts generated
  course text rows across courses, lessons, pages, blocks, quizzes, questions,
  options, and media seed rows, and marks the job completed in the same database
  transaction;
* `public.fail_ai_generation_job(...)` marks failed jobs or requeues retryable
  failures;
* worker RPCs are `SERVICE_ROLE_ONLY`, explicitly revoked from `anon` and
  `authenticated`, and classified in `private.rpc_security_classifications`;
* `generateAiCourseDraft(...)` and `extendCourseWithAiLessons(...)` now validate
  input, create queued `course_text` jobs, and redirect with the job id instead
  of calling the model and materializing rows inside the admin request;
* `POST /api/admin/ai/jobs/process` processes queued jobs through a
  service-role worker, authorized by `AI_GENERATION_WORKER_SECRET` or
  `CRON_SECRET`.
* `GET /api/admin/ai/jobs/process` uses the same worker path for Vercel Cron,
  and `vercel.json` schedules it daily after notification dispatch.
* `reviseCourseTextWithAi(...)` now validates the admin request, enqueues a
  `revise_course` job, and returns immediately instead of calling the model and
  replacing the course tree inside the request;
* `public.replace_ai_course_text_job(...)` transactionally replaces an
  unpublished AI course's generated text tree and media seed rows, then marks
  the running job completed through the existing materialization primitive.
* Course media, lesson media, and individual media-slot generation now enqueue
  `media_assets` jobs and run through the worker instead of generating images
  inside admin server actions;
* media worker execution selects targets deterministically, skips unsupported
  or duplicate targets before generation, and runs image calls with bounded
  concurrency.
* production `GET /api/admin/ai/jobs/process` was verified with
  `Authorization: Bearer $CRON_SECRET`; Vercel returned `200` and the worker
  claimed and failed a stale invalid media job as a non-retryable validation
  failure.
* `supabase/tests/database/ai_generation_worker.sql` now covers stale lease
  recovery, fresh-lock claim exclusion, retry versus permanent failure
  handling, transactional no-partial-materialization rollback, and
  service-role-only worker RPC privileges.

Remaining VE-AI-001 work:

* none tracked in this remediation item after the current implementation and
  linked pgTAP validation.

---

# VE-DATA-001

## Generate and enforce Supabase database types

**Priority:** P1

### Problem

Affected globally, particularly:

```text
lib/supabase.ts
lib/supabase-server.ts
lib/supabase-learning.ts
lib/supabase-rewards.ts
lib/supabase-recommendations.ts
lib/ads.ts
lib/values-assessment.ts
lib/admin.ts
app/admin/**
```

The repository initially contained roughly 132:

```ts
.returns<SomeHandWrittenType>()
```

calls.

Supabase clients are not parameterized with a generated `Database` contract.

Current cleanup status:

* `types/database.ts` is generated from the linked `public` schema and committed.
* Browser, server, plain, and admin Supabase client factories are parameterized with `Database`.
* `db:types`, `db:types:check`, and `db:types:check:ci` scripts are available.
* Runtime reward-redemption schema-version fallback has been removed.
* Handwritten Supabase result overrides have been removed across `lib`, `app`, and `components`: no `.returns<T>()`, `maybeSingle<T>()`, or `single<T>()` call sites remain.
* Converted modules include learner catalog/rewards/recommendations/notifications/value-profile/personalized-recommendations/XP settings, ad decision/reporting paths, admin read models, course admin workflows, and small notification dispatch/push prompt call sites.
* CI wiring for local migration-replay Supabase type drift detection is in place
  through `.github/workflows/ci.yml`.
* `db:types:check:ci` remains available for explicit linked-project drift checks
  when `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` are configured.

### Required architecture

Generate:

```text
types/database.ts
```

from the actual Supabase schema.

Use:

```ts
createClient<Database>()
createBrowserClient<Database>()
createServerClient<Database>()
```

as appropriate.

Add a script such as:

```text
db:types
```

for regeneration.

Use generated:

```text
Tables
Insert
Update
Enums
Functions
```

rather than manually reproducing database row definitions.

### Compatibility cleanup

Affected legacy branch:

```text
app/api/rewards/[id]/redeem/route.ts
```

currently retries a query based on an error message if `distribution_mode` does not exist.

Remove runtime schema-version inference once migration guarantees are established.

### Acceptance tests

* generated DB type is committed or reproducibly generated;
* CI detects schema/type drift;
* Supabase clients use `Database`;
* critical modules no longer use handwritten row contracts;
* ideally no `.returns<T>()` remains where generated inference is sufficient;
* reward redemption does not infer schema version from database error strings.

---

# VE-API-001

## Introduce runtime request validation

**Priority:** P1

### Problem

Many external boundaries currently use:

```ts
const body = (await request.json()) as SomeType;
```

and scattered manual parsing helpers.

TypeScript does not validate HTTP input.

### Required architecture

Introduce a runtime validation library such as:

```text
Zod
Valibot
```

Use schemas for:

```text
API mutation requests
server actions
admin commands
AI generation requests
quiz submissions
reward mutations
notification preference updates
signup inputs
```

Pattern:

```ts
const InputSchema = z.object({
  ...
});

type Input = z.infer<typeof InputSchema>;
```

At the transport boundary:

```text
parse
validate
normalize
call application use case
```

### Current implementation status

JSON API mutation routes now use a shared runtime request validator:

```text
lib/request-validation.ts
```

Covered API boundaries:

```text
app/api/admin/learning/blocks/route.ts
app/api/admin/learning/builder/route.ts
app/api/admin/learning/reorder/route.ts
app/api/ads/event/route.ts
app/api/ads/house-event/route.ts
app/api/auth/oauth-signup/prepare/route.ts
app/api/auth/signup/route.ts
app/api/lesson-progress/route.ts
app/api/missions/[id]/proof/route.ts
app/api/notifications/push-subscription/route.ts
app/api/quizzes/[id]/answer/route.ts
app/api/quizzes/[id]/start/route.ts
app/api/quizzes/[id]/submit/route.ts
app/api/redemptions/[id]/claim/route.ts
app/api/referrals/accept/route.ts
app/api/referrals/visit/route.ts
```

Implemented behavior:

* malformed JSON returns structured `400` responses;
* non-object JSON request bodies are rejected;
* required string/object/array fields are validated before domain calls;
* event/proof/reorder enum values are rejected at the boundary;
* integer/range validation is applied to admin learning builder numeric fields before RPC execution;
* unsafe `request.json()` casts have been removed from `app/api`;
* direct admin course catalog FormData actions now parse through
  `lib/admin-course-validation.ts` before RPC execution, covering course,
  lesson, lesson page/block, quiz settings, and quiz question mutations;
* large admin FormData mutation surfaces now parse through explicit validators
  before server-action domain/RPC execution:
  `lib/admin-ad-validation.ts`, `lib/admin-ai-validation.ts`,
  `lib/admin-inventory-validation.ts`, and
  `lib/admin-reward-validation.ts`;
* reward thumbnail validation now propagates nested URL issues into the parent
  reward/perk prize mutation result instead of dropping them;
* admin ad campaign/flight/billing and reward/inventory availability windows
  reject inverted date ranges before domain calls;
* unit coverage exists in `tests/unit/request-validation.test.mjs`.
* FormData unit coverage exists in `tests/unit/admin-course-validation.test.mjs`
  for required fields, enum rejection, numeric ranges, URL normalization, quiz
  option rules, and canonical domain payloads.
* Follow-up FormData unit coverage exists in:
  `tests/unit/admin-ad-validation.test.mjs`,
  `tests/unit/admin-ai-validation.test.mjs`,
  `tests/unit/admin-inventory-validation.test.mjs`, and
  `tests/unit/admin-reward-validation.test.mjs`.

Remaining optional architecture follow-up:

* decide whether to adopt a package validator such as Zod/Valibot once dependency changes are allowed, or keep the local zero-dependency validator.

### Acceptance tests

* malformed JSON returns 400;
* missing required fields return structured validation errors;
* unexpected enum values are rejected;
* numbers/ranges are validated before domain execution;
* mutation handlers no longer use unsafe request-body casts;
* domain code receives validated values.

---

# VE-OBS-001

## Replace silent failure with explicit error handling and observability

**Priority:** P1

### Problem

Examples:

```text
lib/supabase-learning.ts
app/dashboard/page.tsx
app/notifications/page.tsx
app/lessons/[id]/page.tsx
app/courses/[id]/page.tsx
app/xp-store/page.tsx
```

Current patterns include:

```ts
catch {
  return [];
}
```

and:

```ts
.catch(() => null)
.catch(() => 0)
.catch(() => [])
```

This converts infrastructure failures into valid empty application states.

Also:

```text
app/dashboard/page.tsx
```

currently contains:

```ts
profile?.xp_balance_cached ?? 45232
```

which can show fake XP in a configured live environment.

### Required architecture

Introduce an application error taxonomy, for example:

```text
ValidationError
AuthenticationError
AuthorizationError
NotFoundError
ConflictError
DependencyUnavailableError
InvariantViolationError
```

Introduce structured logging:

```text
error type
operation
request/job context
user identifier where appropriate
resource identifier
underlying error
```

Optional UI sections may degrade gracefully, but the failure must still be observable.

Explicitly distinguish:

```text
valid empty result
dependency failed
resource not found
unauthorized
```

### Current implementation status

Initial observability pass is implemented:

```text
lib/app-errors.ts
tests/unit/app-errors.test.mjs
```

Implemented behavior:

* application error taxonomy now includes validation, dependency-unavailable, and invariant-violation errors;
* structured server logs include error type/code/status, operation, user/resource context where supplied, metadata, and underlying error details;
* structured logs intentionally route to JSON `console.error`; deployed runtime log capture is the sink for now, with no custom external endpoint added in application code;
* `lib/supabase-learning.ts` no longer converts Supabase failures into empty catalogs or `null` detail results; valid empty published-content results still return empty arrays/null;
* dashboard live XP fallback now uses `0` when a configured user profile is missing, and logs the missing profile invariant;
* optional dashboard, notifications, profile, XP store, missions, course, and lesson modules degrade with explicit logged fallbacks rather than silent `.catch(() => [])` / `.catch(() => 0)` / `.catch(() => null)`;
* notifications page now distinguishes a real empty inbox from a notification-load failure with a safe client message;
* learning-dependent API routes return safe `503` messages instead of leaking underlying dependency details.
* admin course planner hidden JSON FormData parsing now fails closed as validation errors instead of silently falling back;
* invalid stored AI course plans and cleanup rollback failures under `app/admin/courses/*` are logged with operation and plan/course/job context.
* profile loading now treats Supabase/auth query errors as dependency failures instead of collapsing them into a missing-profile state;
* dashboard missing-profile XP fallback and notification page load-state decisions are covered by unit tests, including the "zero XP, logged invariant" and "load failed, not empty inbox" cases.

### Acceptance tests

* database outage is not interpreted as empty catalog;
* failed notification count query is logged/observable;
* live-mode missing profile does not display 45,232 XP;
* optional dashboard modules may degrade without crashing the whole page;
* errors include operation/context information;
* sensitive information is not leaked into client error messages.

---

# VE-NOTIF-002

## Restrict learner notification mutations

**Priority:** P1

### Problem

Historical policy:

```text
supabase/migrations/20260524203617_user_notifications.sql
```

allows users to UPDATE any notification row belonging to themselves.

The intended learner action appears primarily to be marking notifications read.

### Required architecture

Remove generic learner UPDATE capability.

Expose a scoped command:

```text
mark_notification_read(notification_id)
```

and, if required:

```text
mark_all_notifications_read()
```

The command determines:

```text
user_id = auth.uid()
```

and only changes permitted fields such as:

```text
read_at
```

### Acceptance tests

Learner cannot alter:

```text
title
body
category
event_type
cta
notification data
user_id
```

Learner can mark their own notification read.

Learner cannot mark another user's notification read.

### Current implementation status

Implemented and validated:

* `supabase/migrations/20260729201500_restrict_notification_read_mutations.sql`
  removes generic learner `UPDATE` access on `public.user_notifications`;
* `public.mark_notification_read(uuid)` and
  `public.mark_all_notifications_read()` are the scoped authenticated commands
  for learner read-state changes;
* both commands derive the learner identity from `auth.uid()` and only update
  `read_at` on rows owned by that identity;
* `app/notifications/actions.ts` calls the scoped RPCs instead of directly
  updating notification rows;
* `supabase/tests/database/notification_security.sql` verifies authenticated
  learners cannot directly update notification rows, can mark owned
  notifications read, cannot mark another user's notification read, and can
  mark remaining owned notifications read;
* linked pgTAP validation passes with `notification_security.sql .. ok`.

---

# VE-ARCH-001

## Split god modules into vertical feature boundaries

**Priority:** P1, after P0 stabilization

### Current hotspots

Approximate sizes from the audit:

```text
app/admin/courses/ai-actions.ts             4217 lines
lib/admin.ts                                2401
app/admin/courses/[id]/page.tsx             1610
components/admin/LessonPageBuilder.tsx      1556
lib/demo-progress-store.ts                  1292
app/admin/courses/planner-actions.ts        1131
components/admin/PerkPrizeManager.tsx       1043
components/rewards/XPStore.tsx              1038
```

### Problem

Large modules currently mix:

```text
transport
database queries
domain rules
validation
mapping
workflow orchestration
UI state
```

### Required architecture

Progressively introduce vertical features:

```text
features/
  learning/
    domain/
    application/
    data/
    admin/
    learner/

  quizzes/
  rewards/
  missions/
  notifications/
  referrals/
  assessment/
  recommendations/
  ads/
```

Server actions/routes should become thin.

Example:

```ts
export async function updateCourseAction(rawInput: unknown) {
  const context = await requireAdmin();
  const command = UpdateCourseSchema.parse(rawInput);

  return updateCourse(context, command);
}
```

Business rules must live outside React components and route handlers.

### Important

Do not mechanically split files merely to reduce line count.

Move code according to responsibility and ownership.

### Acceptance tests

* business logic can be unit tested without rendering React;
* database access is isolated behind feature-specific adapters/use cases;
* UI components no longer contain substantial persistence logic;
* `lib/admin.ts` is decomposed into feature-specific modules;
* AI orchestration no longer lives in a single 4,000-line action file;
* behavior remains unchanged.

### Current implementation status

Implementation status after the VE-ARCH-001 closeout pass:

* `features/ai-generation/data/jobs.ts` now owns durable AI generation job
  persistence and worker RPC access for create/update/claim/fail/materialize
  operations;
* `features/ai-generation/data/workflow.ts` now owns AI course workflow row
  types, read-model queries, media asset loading, revision data loading, and
  audit event persistence, plus AI status recompute, media approval reset, and
  media-scope approval promotion persistence;
* `features/ai-generation/data/media-assets.ts` now owns learning media asset
  lookup, generation-status persistence, and applying/clearing generated media
  targets on courses, lessons, lesson pages, and managed page image blocks;
* `features/ai-generation/domain/workflow-status.ts` now owns AI-generated
  course/lesson guards, media preview/approval predicates, and aggregate AI
  text/media/publish status derivation, course status patch construction, and
  lesson media approval readiness rules;
* `features/ai-generation/domain/generated-tree.ts` now owns AI draft-to-row
  mapping, slug/text ID helpers, generated lesson duplicate checks, page
  placement parsing, and AI block sanitization for generated lesson content;
* `features/ai-generation/domain/media-planning.ts` now owns AI media prompt
  planning, course/lesson media seed-row creation, media target resolution, and
  generated image payload shaping, including course-level cover/thumbnail seed
  row construction used by course creation and revision jobs;
* `features/ai-generation/domain/revision.ts` now owns AI course extension
  context shaping, revision prompt context, feedback history handling, and
  recommended quiz sizing for revisions;
* `features/ai-generation/application/form-input.ts` now owns repeated AI
  workflow form helpers for redirect targets, boolean flags, image presentation
  input, stored image payload strings, required change requests, and continuity
  instructions;
* `features/ai-generation/application/generation-form.ts` now owns
  AI-generation form validation and canonical input parsing outside the server
  action facade, with focused unit coverage for valid and invalid submissions;
* `features/ai-generation/application/job-prompts.ts` now owns durable worker
  job prompt primitives, media job mode inference, and AI generation input
  normalization without importing the `server-only` model generator at runtime;
* `features/ai-generation/application/job-orchestration.ts` now owns
  server-only AI generation job enqueue helpers and worker dispatch/failure
  handling, while receiving route/action cache revalidation as an explicit
  boundary callback;
* `features/ai-generation/application/job-requests.ts` now owns server-only
  admin AI job request preparation for create-course, extend-course, revise-text,
  course-media, and lesson-media queueing, including AI workflow validation and
  stored feedback fallback handling before jobs are enqueued;
* `features/ai-generation/application/course-text-jobs.ts` now owns the
  server-only create/extend/revise course text job processors, including model
  calls, generated tree materialization, revision note updates, and audit event
  persistence through the extracted data/domain boundaries;
* `features/ai-generation/application/media-jobs.ts` now owns the server-only
  course/lesson/single-asset media job processors, including legacy prompt
  normalization, media seed insertion, target resolution, image work item
  preparation, media status resets, job result persistence, and audit event
  persistence through the extracted data/domain boundaries;
* `features/ai-generation/application/text-review.ts` now owns the server-only
  course/lesson text approval and change-request commands, including text
  status transitions, revision feedback persistence, quiz status propagation,
  aggregate status recomputation, and audit event persistence through the
  extracted data/domain boundaries;
* `features/ai-generation/application/media-review.ts` now owns the
  server-only course/lesson media approval, manual media approval, and media
  change-request commands, including required media validation, manual media
  asset upsert, media status transitions, revision feedback persistence,
  aggregate status recomputation, and audit event persistence through the
  extracted data/domain boundaries;
* `features/ai-generation/application/course-finalization.ts` now owns
  server-only legacy media normalization and approved AI course publishing,
  including media reset/status recomputation, publish status propagation to
  lessons/quizzes, and audit event persistence through the extracted
  data/domain boundaries;
* `features/ai-generation/application/media-asset-commands.ts` now owns
  server-only single-media asset generation queueing, media asset approval,
  library media reuse, and manual media asset saves, including target
  application/clearing, media approval reset, status recomputation, and audit
  event persistence through the extracted data/domain boundaries;
* `features/ai-generation/application/media-worker.ts` now owns media worker
  bounded-concurrency execution, generated/reused/failed/skipped outcome
  aggregation, and generated asset completion shaping without invoking media
  generation or Supabase directly;
* `features/ai-generation/application/media-work-items.ts` now owns the
  server-only media work-item execution path that calls the image generator and
  persists generated/skipped/failed asset outcomes through the media asset data
  boundary;
* `features/ai-generation/application/media-targets.ts` now owns pure managed
  page-image block payload/lookup helpers, lesson page grouping, legacy media
  asset type normalization, and manual page-media target-kind resolution used
  by the media asset data adapter and server actions;
* `tests/unit/ai-generation-workflow-status.test.mjs` covers those extracted
  business rules, status patch construction, and lesson media readiness without
  rendering React or invoking server actions;
* `tests/unit/ai-generation-generated-tree.test.mjs` covers generated-tree row
  shaping and duplicate lesson rejection without invoking server actions or the
  model provider;
* `tests/unit/ai-generation-media-planning.test.mjs` covers media seed planning,
  course-level cover/thumbnail row construction, duplicate avoidance, target
  resolution, and image payload shaping without invoking server actions or media
  generation;
* `tests/unit/ai-generation-revision.test.mjs` covers revision context,
  feedback history, generated prompt fallback data, and revision-note assembly
  without invoking server actions or the model provider;
* `tests/unit/ai-generation-form-input.test.mjs` covers the extracted form
  helper normalization without invoking server actions;
* `tests/unit/ai-generation-job-prompts.test.mjs` covers extracted worker prompt
  parsing, media mode fallback behavior, and generation input normalization
  without invoking server actions or the model provider;
* `tests/unit/ai-generation-media-worker.test.mjs` covers extracted media worker
  concurrency limits, outcome aggregation, and completed asset metadata shaping
  without invoking server actions, media generation, or Supabase;
* `tests/unit/ai-generation-media-targets.test.mjs` covers managed page-image
  block payload stamping, asset-owned block lookup, page grouping, legacy media
  asset type normalization, and manual target-kind resolution without invoking
  server actions or Supabase;
* `tests/unit/planner-domain.test.mjs` covers planner primitive helpers,
  selected-brief edit merging, note/continuity builders, stored-plan parsing,
  and expansion context normalization without rendering React, invoking server
  actions, calling Supabase, or loading the server-only OpenAI adapter;
* `app/admin/courses/ai-actions.ts` imports the AI job data boundary instead
  of embedding queue persistence and admin RPC plumbing directly in the server
  action/orchestration module, and now also imports the workflow data boundary
  media asset data boundary, and domain boundaries instead of embedding core
  read queries, status rules, generated lesson row-shaping logic, media planning
  rules, course-level media seed row construction, revision prompt context
  rules, learning media asset lookup/target persistence, AI status
  recompute/reset/promotion persistence, plus small application boundaries for
  repeated request parsing, AI-generation form parsing, durable worker job
  prompt parsing, course text job processing, job enqueue/worker dispatch,
  admin job request preparation, text review commands, media review commands,
  course finalization commands, single-media asset commands, media job
  processing, media worker execution bookkeeping and server-only work-item
  processing, and managed page-image target payloads/normalization;
* `app/admin/courses/learning-cache.ts` now owns shared Next cache
  revalidation for course/lesson learner and admin paths, removing duplicate
  learning-path revalidation code from the AI server action facade and the AI
  worker API route;
* `features/learning/admin/data.ts` now owns admin learning/course read models
  and data loaders for courses, lessons, lesson detail composition, learning
  media assets, course categories, and AI course plans; `lib/admin.ts`
  re-exports those APIs for compatibility while no longer embedding their
  implementation;
* `features/missions/admin/data.ts`,
  `features/recommendations/admin/data.ts`, and
  `features/content-values/admin/data.ts` now own mission/proof read models,
  dashboard recommendation read models, and content value-tag admin loaders,
  while `lib/admin.ts` keeps compatibility re-exports for existing admin pages;
* `features/users/admin/data.ts` and `features/xp/admin/data.ts` now own admin
  profile listing/lookup, XP settings, manual XP grant status, and XP ledger
  read models; `lib/admin.ts` imports only the profile lookup it still needs
  for remaining reward/redemption composition and re-exports the public admin
  APIs for compatibility;
* `features/campaigns/admin/data.ts` now owns campaign admin list/detail
  loaders, campaign lookup-by-id composition support, and campaign reward
  analytics; `lib/admin.ts` imports only the campaign lookup helper it still
  needs for remaining reward composition and re-exports the public campaign
  APIs for compatibility;
* `features/rewards/admin/data.ts` now owns base reward list loaders, reward
  lookup-by-id composition support, and redemption list/export read models;
  `lib/admin.ts` imports the reward list/lookup helpers it still needs for
  remaining perk detail and draw composition and re-exports the public reward
  and redemption APIs for compatibility;
* `features/rewards/admin/perks.ts` now owns reward detail composition,
  inventory/adjustment detail rows, perk program summaries, prize candidate and
  assignment counts, release bucket handling, perk analytics/trends, and perk
  draw history; `lib/admin.ts` is now a compatibility facade plus the shared
  admin guard/overview loader;
* `features/admin/application/context.ts` now owns the shared admin guard and
  dashboard overview loader; `lib/admin.ts` is now a server-only compatibility
  export barrel for existing admin pages and actions;
* `features/ads/admin/data.ts` and `features/ads/admin/types.ts` now own admin
  ads read-model loading and reusable ads row types, while the ads app route
  files import the feature data boundary directly;
* `features/ads/admin/commands.ts` now owns admin ads form validation
  unwrapping, RPC payload construction, creative image validation/upload, and
  ad maintenance command execution; `app/admin/ads/actions.ts` is now a thin
  server-action facade for admin authentication, cache revalidation, and
  redirects;
* `features/learning/admin/planner-domain.ts` now owns AI course-planner
  parsing helpers, selected-brief merging, ID/URL helpers, stored-plan parsing
  diagnostics, and prompt/note builders that do not require Supabase,
  redirects, cache revalidation, or model-generator configuration;
* `features/learning/admin/planner-model.ts` now owns importable planner
  types, stored-plan parsing, and normalization helpers that were previously
  coupled to the server-only OpenAI planner adapter; `lib/ai-course-planner.ts`
  remains the server-only generation adapter and compatibility export surface,
  while planner UI/data modules import pure parsing from the feature model;
* `features/learning/admin/planner-data.ts` now owns planner Supabase read
  models for saved planner records and course expansion context assembly;
* `features/learning/admin/planner-commands.ts` now owns simple planner
  selected/dismissed state transitions for `ai_course_plans`, while
  `app/admin/courses/planner-actions.ts` keeps admin authentication,
  revalidation, redirects, and larger AI generation handoff flows;
* `features/learning/admin/planner-commands.ts` now also owns planner
  new-course brief generation and course-expansion suggestion generation
  use cases, including AI planner calls and `ai_course_plans` draft
  persistence; the app server actions only authenticate, revalidate, and
  redirect for those flows;
* `features/learning/admin/planner-commands.ts` now owns planner course-shell
  creation, including course/media/audit writes, selected-plan persistence,
  and rollback cleanup; `app/admin/courses/planner-actions.ts` keeps the
  admin-authentication, cache-revalidation, and redirect facade for that flow;
* `features/learning/admin/planner-commands.ts` now owns the remaining planner
  generation handoff flows for direct course drafts, planned lesson generation,
  and expansion-suggestion lesson generation, including planner status updates
  and AI draft `FormData` preparation; `app/admin/courses/planner-actions.ts`
  is now a thin facade for admin authentication, cache revalidation, redirects,
  and calling the existing AI generation server actions;
* `features/learning/admin/course-detail-data.ts` now owns the admin course
  detail page data composition, including lesson page/quiz/question fan-out,
  planner-shell continuation state, media approval validation state, feedback
  extraction, course shell media lookup, and lesson/media grouping maps;
  `app/admin/courses/[id]/page.tsx` no longer issues direct Supabase table
  queries and remains focused on rendering the existing admin course workspace;
* `features/learning/admin/course-detail-workflow-section.tsx` now owns the
  admin course detail AI workflow panel UI, including text/media approval
  controls, planned-lesson continuation, and text/media revision loops, with
  the page passing server actions in explicitly so feature UI does not import
  the app action facade directly;
* `features/learning/admin/course-detail-media-registry-section.tsx` now owns
  the admin course detail advanced media registry UI, including legacy media
  normalization controls, media approval blockers/warnings, raw asset editing,
  library reuse, single-asset generation, and asset approval controls, with
  server actions still passed in explicitly from the app route;
* `features/learning/admin/course-detail-expansion-section.tsx` now owns the
  admin course detail expansion assistant UI, including saved expansion-plan
  rendering and selected-suggestion lesson draft generation, with planner
  actions passed in explicitly from the app route;
* `features/learning/admin/course-detail-shell-media-section.tsx` now owns the
  admin course detail thumbnail/cover positioning UI, including course shell
  media save, library reuse, single-asset generation, and approval controls,
  with media actions passed in explicitly from the app route;
* `features/learning/admin/course-detail-lesson-review-section.tsx` now owns
  the admin course detail lesson review and add-lesson UI, including lesson
  preview frames, per-lesson status cards, publish/unpublish controls,
  pagination, and the blank lesson creation form, with lesson actions passed in
  explicitly from the app route;
* `features/learning/admin/lesson-detail-data.ts` now owns the admin lesson
  workspace read-model composition, including lesson detail, value tags,
  lesson-scoped media assets, reusable course media library rows, XP totals,
  media approval validation, manual-media detection, and stored text/media
  feedback extraction; `app/admin/courses/lessons/[id]/page.tsx` no longer
  composes Supabase lesson/media/tag loaders directly;
* `features/learning/admin/lesson-detail-ai-media-section.tsx` now owns the
  admin lesson workspace AI workflow and lesson media registry UI, including
  lesson text/media approval controls, text/media change-request forms,
  regeneration-with-feedback controls, per-asset media editing, library reuse,
  single-asset generation, and asset approval controls, with lesson media
  actions passed in explicitly from the app route;
* `features/learning/admin/lesson-page-builder-domain.ts` now owns the pure
  lesson page builder logic for draft snapshots, save reconciliation,
  page/block reordering, draft merge recovery, payload normalization, block
  summaries, and learner-preview mapping; `LessonPageBuilder` now imports
  those helpers instead of defining them inline, and
  `tests/unit/lesson-page-builder-domain.test.mjs` covers the extracted
  behavior without rendering React;
* `features/learning/admin/lesson-page-builder-ui.tsx` now owns the lesson
  page builder UI panels and editors, including page navigation/reorder
  controls, page settings, content block editors, the add-content toolbar, and
  the learner preview frame; `components/admin/LessonPageBuilder.tsx` is now
  reduced to client hydration, autosave, save reconciliation, draft mutation
  handlers, and three feature-panel calls;
* `features/progress/demo/store.ts`, `features/progress/demo/xp-policy.ts`,
  and `features/progress/demo/mission-policy.ts` now own demo progress store
  bootstrap, demo XP cap/date-window behavior, and deterministic mission
  scope/claim/progress policy helpers; `lib/demo-progress-store.ts` keeps the
  same public API while delegating these responsibilities, and
  `tests/unit/demo-progress-policy.test.mjs` covers the extracted behavior;
* `features/rewards/admin/perk-prize-manager-domain.ts` and
  `features/rewards/admin/perk-prize-manager-ui.tsx` now own reusable perk
  prize labels, defaults, notices, and field-level prize pool panels;
  `components/admin/PerkPrizeManager.tsx` keeps manager state and the
  server-action facade while delegating pure rules and shared UI, and
  `tests/unit/perk-prize-manager-domain.test.mjs` covers the extracted domain
  behavior without rendering React or invoking server actions;
* `features/rewards/learner/xp-store-domain.ts` and
  `features/rewards/learner/xp-store-ui.tsx` now own XP Store redemption
  labels, native fulfillment copy, claim-field sanitization, pseudo-QR payload
  generation, loading/thumbnail UI, and fulfillment renderers;
  `components/rewards/XPStore.tsx` keeps learner store state, pagination,
  API refresh/redeem flows, and modal wiring, and
  `tests/unit/xp-store-domain.test.mjs` covers the extracted domain behavior
  without rendering React or calling reward APIs;
* final acceptance review confirms the stated VE-ARCH-001 architecture items
  are covered: extracted business rules have direct unit coverage, Supabase
  access is isolated behind server-only feature data/use-case modules, the
  original admin and learner UI hotspots no longer embed substantial
  persistence logic, `lib/admin.ts` is decomposed into feature exports, and AI
  orchestration no longer lives in a single 4,000-line server action file;
* the extraction is behavior-preserving and keeps worker RPC access
  service-role-only through the existing database functions and pgTAP coverage.

---

# VE-DB-001

## Remove stale `supabase/schema.sql` ambiguity

**Priority:** P1

### Problem

Audit found approximately:

```text
74 tables defined by migration history
24 tables represented in supabase/schema.sql
```

`supabase/schema.sql` is therefore materially stale.

README says:

```text
supabase/migrations
```

is the source of truth.

### Required architecture

There must be one clear schema authority.

Preferred approach:

1. keep migrations as deployment history/source;
2. remove stale hand-maintained `supabase/schema.sql`;
3. provide reproducible local database reset;
4. generate database TypeScript types from the resulting schema;
5. optionally generate a schema dump as a build artifact, not a manually edited source file.

Document the workflow in:

```text
docs/database.md
```

### Acceptance tests

A clean checkout can:

```text
start/reset local Supabase
apply all migrations
generate DB types
run DB tests
```

without consulting `supabase/schema.sql`.

### Current implementation status

Implemented:

* removed the stale hand-maintained `supabase/schema.sql`;
* added `supabase/config.toml` so local Supabase has a committed project config;
* added `supabase/roles.sql` so local reset mirrors the linked project's
  Supabase role/default privilege posture before migrations replay;
* added `supabase/seed.sql` for the permanent pgTAP learner/admin users used by
  local DB tests;
* added local database scripts for start, reset, local type generation, local
  type checking, and one-command local verification;
* added normalized DB type checking so linked and direct local DB generation
  compare schema contracts instead of generator metadata;
* documented the database workflow in `docs/database.md`;
* documented the local/linked DB test split in `docs/testing.md`;
* updated README Supabase notes to make migrations the only checked-in schema
  authority.
* corrected two historical migration syntax errors that prevented clean local
  migration replay. This was a replay-only source correction for invalid SQL
  already applied on the linked project, not a pattern for implementing new
  schema changes in historical migrations.

Validation:

```text
npm run db:verify:local
```

This command intentionally resets the local Supabase database from migrations,
checks generated public-schema TypeScript types, and runs local pgTAP tests. It
does not use `supabase/schema.sql`.

Latest result:

```text
All tests successful.
Files=6, Tests=107
Result: PASS
```

---

# P2: SOPHISTICATION AND LONG-TERM CLEANUP

---

# VE-DEMO-001

## Create an explicit demo/live architecture

**Priority:** P2

### Problem

Affected areas include:

```text
lib/demo-progress-store.ts
lib/supabase-learning.ts
app/dashboard/page.tsx
reward/mission/progress helpers
```

Demo fallback logic is distributed throughout live application code.

Current behaviors vary between:

```text
return seed data
return empty data
return demo snapshot
return magic value
```

### Required architecture

Introduce explicit application mode:

```text
APP_MODE=demo
APP_MODE=live
```

Define repository contracts such as:

```ts
interface LearningRepository {}
interface RewardRepository {}
interface ProgressRepository {}
interface MissionRepository {}
```

Implement:

```text
SupabaseLearningRepository
DemoLearningRepository
```

etc.

Application/domain code should depend on interfaces, not scattered:

```ts
if (!supabase) ...
```

branches.

### Acceptance tests

* live mode never silently serves demo XP;
* live mode never silently serves demo progress;
* demo mode works without Supabase;
* repository contract tests run against demo and live adapters;
* switching mode occurs through centralized configuration.

---

# VE-REC-001

## Upgrade personalization scoring to use actual assessment vectors

**Priority:** P2

### Problem

Affected:

```text
lib/personalized-recommendations.ts
```

The application loads:

```text
user_value_dimension_scores.score
user_value_dimension_scores.confidence
```

but current ranking primarily scores:

```text
primary dimension +50
secondary dimension +35
readiness match +20
untargeted level +10
tag weight ×10
```

The richer score/confidence data is therefore not materially driving recommendations.

### Required architecture

Keep recommendations deterministic and explainable.

Do not replace this with an LLM ranking system.

Introduce a versioned scoring policy using components such as:

```text
dimension fit
assessment confidence
readiness fit
content weight
progression relevance
completion status
novelty/recent exposure
editorial priority
```

A reasonable dimension component:

```text
Σ(
  normalized user dimension score
  × assessment confidence
  × content dimension weight
)
```

Store or return score components so recommendations can be explained and measured.

Example:

```json
{
  "policyVersion": "v2",
  "dimensionFit": 43,
  "readinessFit": 20,
  "novelty": 10,
  "editorial": 5,
  "total": 78
}
```

### Acceptance tests

* changing dimension score changes ranking predictably;
* low-confidence scores influence ranking less than high-confidence scores;
* readiness mismatch behaves according to policy;
* completed content is deprioritized/excluded appropriately;
* algorithm is deterministic;
* recommendation reason corresponds to actual scoring;
* scoring version is recorded.

---

# VE-HARD-001

## Security and maintenance hardening sweep

**Priority:** P2

This ticket contains several smaller audit findings that do not justify separate architectural projects.

---

## A. Restrict remote image hosts

Affected:

```text
next.config.ts
```

Current:

```text
hostname: "**"
```

Inventory actual image sources and replace wildcard HTTPS access with approved host patterns.

### Acceptance

No unrestricted remote image hostname wildcard remains.

---

## B. Simplify auth session middleware coverage

Affected:

```text
middleware.ts
```

Current `shouldRefreshAuthSession()` contains an expanding manual route list.

Routes including newer product surfaces can be omitted accidentally.

Prefer a strategy where matched dynamic routes receive consistent session refresh unless explicitly exempted, or centralize route classification.

### Acceptance

Adding a new authenticated route does not require remembering a second unrelated auth-refresh list.

---

## C. Remove dead API contracts

Affected:

```text
app/api/quizzes/[id]/submit/route.ts
app/api/missions/[id]/claim/route.ts
```

Current quiz submission route pretends to process a quiz but marks every answer incorrect and instructs callers to use another endpoint.

Mission claim route exists only to explain that missions auto-award.

Remove dead APIs or return an explicit deprecation status during a temporary compatibility period.

### Acceptance

There is one canonical supported API for each operation.

---

## D. Remove runtime schema compatibility probing

Affected:

```text
app/api/rewards/[id]/redeem/route.ts
```

Remove logic that retries without `distribution_mode` when database error text implies the column does not exist.

Schema version must be guaranteed through migrations/deployment.

---

## E. Reuse Supabase admin auth context

Affected:

```text
lib/admin.ts
requireAdmin()
```

Current implementation creates a Supabase client and separately calls:

```text
getCurrentUserProfile()
```

without passing the already-created client.

Pass the existing client.

Avoid duplicate authentication/database setup.

---

## F. Fix repository documentation links

Affected:

```text
README.md
```

README currently contains absolute local paths such as:

```text
/Users/scoteritemu/Nu-Project-VE/...
```

Replace them with repository-relative links.

---

# 2. IMPLEMENTATION SEQUENCE

Codex should execute in this order.

## Current status

Phase 0A and Phase 0B P0 remediation are complete and validated by the linked pgTAP gate:

```text
notification_security.sql .. ok
p0_release_gate.sql ........ ok
quiz_security.sql .......... ok
rpc_security.sql ........... ok
xp_ledger_security.sql ..... ok
All tests successful.
Files=5, Tests=89
Result: PASS
```

Phase 1A is complete and validated by the linked pgTAP gate:

* `VE-TEST-001`: app CI, Node unit-test scaffolding, and testing command documentation added; pgTAP remains the linked database security gate.
* `VE-AUTH-001`: production security-secret checks, metadata-trust hardening, and Supabase CAPTCHA configuration notes added.
* `VE-NOTIF-002`: scoped notification mark-read RPCs added; generic learner notification updates removed.

```text
notification_security.sql .. ok
p0_release_gate.sql ........ ok
quiz_security.sql .......... ok
rpc_security.sql ........... ok
xp_ledger_security.sql ..... ok
All tests successful.
Files=5, Tests=96
Result: PASS
```

Phase 1B is complete:

* `VE-PROGRESS-001`: complete and validated. Atomic `complete_lesson_page(...)` RPC, app callsite update, and progress pgTAP coverage are in place.
* `VE-DATA-001`: database type contract generated from the linked public schema, Supabase client factories parameterized with `Database`, `db:types`/`db:types:check`/`db:types:check:ci` scripts added, reward redemption schema-version fallback removed, handwritten Supabase result overrides removed across `lib`, `app`, and `components`, and GitHub Actions type-drift wiring added. Repository owner must configure `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` secrets for the CI job to enforce linked drift.
* `VE-API-001`: JSON API mutation routes, direct admin course catalog FormData actions, reward/inventory/ads FormData actions, and AI generation/planner FormData actions use explicit runtime validation before domain/RPC execution. Remaining optional architecture decision: adopt Zod/Valibot later, or keep the local zero-dependency validators.
* `VE-OBS-001`: explicit application error taxonomy, structured server logging, logged optional fallbacks, profile-load dependency failure handling, notification load-failure UI state, and unit coverage for missing-profile XP and notification failure states are in place.
* `VE-DB-001`: stale `supabase/schema.sql` removed, migrations are the only checked-in schema authority, local Supabase config/roles/seed workflow is documented, linked/local type-drift checks are scripted, and `npm run db:verify:local` validates clean local replay, type generation, and pgTAP tests.

```text
notification_security.sql .. ok
p0_release_gate.sql ........ ok
progress_security.sql ...... ok
quiz_security.sql .......... ok
rpc_security.sql ........... ok
xp_ledger_security.sql ..... ok
All tests successful.
Files=6, Tests=107
Result: PASS
```

Phase 1C is complete:

* `VE-AI-001`: AI course text, revision, and media generation now run through durable `ai_generation_jobs`, service-role-only worker RPCs, transactional materialization/replacement functions, bounded media processing, worker cron/API authorization, and pgTAP coverage for leases, retries, rollback behavior, and RPC privileges.
* `VE-ARCH-001`: major god-module hotspots have been split into feature data/application/domain/UI boundaries for AI generation, learning admin, planner, lesson builder, rewards/perks, XP store, demo progress, ads, and admin facades, with unit coverage for extracted business logic and a final acceptance pass against the remediation criteria.

Latest app-side validation for Phase 1C:

```text
npm run ci
Result: PASS

npm run build
Result: PASS

git diff --check
Result: PASS
```

Phase 2 remediation status:

* `VE-DEMO-001`: cleaned up against the required architecture. Explicit
  `APP_MODE=demo|live` configuration is centralized in `lib/app-mode.ts`;
  learning, progress, mission, and reward repository contracts/adapters exist
  under `features/app/repositories`; learner dashboard, course library, course
  detail, lessons, quiz/results, invite, XP store, missions, rewards API, quiz
  attempts, lesson progress, auth/profile UI, signup, redemptions, and admin
  auth route through explicit demo/live mode instead of treating missing
  Supabase env vars as an implicit demo switch. `lib/supabase-learning.ts` is
  live-only; seed learning content is served by `DemoLearningRepository`.
* `VE-DEMO-001` repository contract coverage now runs against both demo adapters
  and live adapters backed by the local Supabase API via
  `npm run test:repositories:local`.
* `VE-REC-001`: cleaned up against the required scoring policy. Personalized
  dashboard recommendations use deterministic v2 score components for dimension
  fit, assessment confidence, readiness fit, content weight, progression
  relevance, completion status, novelty/recent exposure, and editorial priority.
  The dimension component now aggregates all content value tags with the
  documented `score × confidence × content weight` shape instead of selecting a
  single best tag or relying on primary/secondary labels as numeric shortcuts.
  Returned recommendation items include `score_policy_version` and
  `score_components`; recommendation reasons are built from the selected score
  components.
* `VE-HARD-001`: cleaned up against the hardening checklist. Next image remote
  patterns are limited to Unsplash seed assets and configured Supabase Storage;
  middleware now refreshes auth consistently for matched dynamic routes without
  an expanding authenticated-route list; deprecated quiz submit and mission
  claim APIs return explicit `410 Gone`; reward/admin schema compatibility
  probes were removed so migrations define the supported schema; admin auth
  reuses the existing Supabase client when loading the current profile; README
  links are repository-relative.
* Phase 2 cleanup is complete for `VE-DEMO-001`, `VE-REC-001`, and
  `VE-HARD-001`.
* Speed remediation `P1.1` preserves the mission/XP security boundary while
  removing mission-list N+1 reads. `get_dashboard_mission_state(jsonb)` is a
  stable, self-scoped read model that revalidates public, organisation and
  programme delivery context and returns current-caller progress, award, proof
  and referral state in one operation. Rendering cannot award XP or create
  contextual referral tokens; those mutations remain explicit authenticated
  domain actions with pgTAP, repository and browser coverage.
* Speed remediation `P1.2` establishes an explicit first-useful-HTML boundary
  on the learner dashboard. Identity/profile, XP, learning catalogue/progress,
  continue-learning state, and basic navigation remain in the awaited core;
  missions, rewards, ads, recommendations, organisation switcher organisations,
  and notification decoration stream through logged fail-soft Suspense loaders.
  Personalized recommendation profile/scores remain request-scoped while active
  dimensions and published-content tags are cached separately, invalidated by
  content-tag admin mutations, and loaded with one candidate-tag read instead of
  one query per content type. Unit and browser contracts prove core-before-
  secondary rendering without weakening existing RLS or repository boundaries.
* The repository guardrail skill now makes those performance choices standing
  policy. Shared Codex/Claude context hooks reload the canonical rules at session
  start and after compaction, while `npm run test:guardrails` explicitly gates
  the repaired auth-routing, focused projection, organisation-context, set-wise
  mission-state and first-useful-HTML contracts in CI.

Engineering remediation addendum status:

* `VE-SEC-002`: complete. Three residual privileged RPC passes have been
  pushed and linked-DB validated. The current pgTAP gate proves direct client
  execution is denied for reviewed internal/service-only/trigger-only
  functions, `grant_mission_award` is not callable by API roles, registry/ACL
  semantic checks cover the classified function surface, and public read,
  public telemetry, authenticated read, and authenticated context-write helpers
  are no longer mislabeled as generic self-scoped RPCs. A test-only positive
  mission-flow assertion has also been added locally to prove the supported
  `award_valid_mission_xp(...)` path still works after `grant_mission_award(...)`
  was locked down. Linked pgTAP validation passes with 136 assertions.
* `VE-QUIZ-003`: complete. `answer_quiz_question(...)` now takes a
  transaction-scoped advisory lock for `user_id + Africa/Lagos local date`
  before reading daily quiz XP and posting ledger rows. A local concurrency
  regression creates two simultaneous earning attempts and proves the daily cap,
  ledger, cached balance, sequential earning, duplicate-answer, and practice
  retry invariants. The forward migration has been pushed to the linked
  project, and linked pgTAP validation passes with 136 assertions.
* `VE-AI-002`: complete. Worker completion/failure RPCs now require the worker
  id that currently holds the job lease, stale workers are rejected after lease
  reclamation, unfenced worker RPC signatures are no longer externally
  executable by `service_role`, and media jobs now complete through a fenced RPC
  instead of direct table updates. Local and linked pgTAP validation pass with
  140 assertions, and app-side checks pass.
* `VE-TEST-002`: complete. GitHub Actions now has a merge-blocking local
  remediation gate that resets/replays migrations, checks local database type
  drift, runs pgTAP, repository integration contracts, the quiz XP concurrency
  regression, and real Playwright browser E2E coverage. The E2E suite creates
  throwaway local users/content and covers real signup, password login,
  learner lesson progress plus quiz XP, reward redemption/history, and the admin
  course status workflow. App-side checks and linked schema type drift are also
  merge-blocking.

Latest app-side validation after Phase 2 cleanup:

```text
npm run typecheck
Result: PASS

npm run lint
Result: PASS

npm run test:unit
Result: PASS, 116 tests

npm run test:repositories:local
Result: PASS against demo adapters and local Supabase live adapters

npm run test:remediation:local
Result: PASS; local db reset/replay, local type drift check, pgTAP
Files=7 / Tests=147, repository contracts, quiz XP concurrency regression,
economic integrity regression, and Playwright E2E 5 passed

npm run test:db
Result: PASS, 7 files / 119 pgTAP tests

npm run ci
Result: PASS; typecheck, lint, 116 unit tests, and production build

npm run build
Result: PASS

git diff --check
Result: PASS
```

Latest focused validation for `VE-REC-001` cleanup:

```text
node --experimental-strip-types --test tests/unit/recommendation-scoring.test.mjs
Result: PASS, 9 tests

npm run typecheck
Result: PASS

npm run lint
Result: PASS

npm run test:unit
Result: PASS, 116 tests

npm run build
Result: PASS

git diff --check
Result: PASS
```

Latest focused validation for `VE-HARD-001` cleanup:

```text
npm run typecheck
Result: PASS

npm run lint
Result: PASS

node --experimental-strip-types --test --test-reporter=dot "tests/unit/**/*.test.mjs"
Result: PASS

npm run build
Result: PASS

git diff --check
Result: PASS
```

Final remediation closure recommendation:

* `VE-AI-003`: complete and linked-DB validated. AI worker claims now issue a
  lock token and incrementing lock version, worker
  completion/failure/materialization/replacement RPCs require the current
  worker id plus token/version, stale or mismatched workers are rejected,
  media worker side-effect writes heartbeat the current lease before
  persistence, and active queued/running job enqueueing uses deterministic
  idempotency keys while allowing later jobs after completion/failure.
* `VE-TEST-003`: complete locally. The remediation gate now includes actual
  signup E2E through `/api/auth/signup`, quiz XP concurrency, organisation AI
  reservation concurrency, concurrent reward redemption coverage, duplicate XP
  mission and reward mission domain-event assertions, and ledger/cache
  consistency checks after economic mutations. The local concurrency/economic
  scripts refuse non-local database URLs by default.
* `VE-SEC-003`: complete and linked-DB validated. RPC governance now compares
  `anon`, `authenticated`, and `service_role` against declared classification
  ACLs, checks classification rows resolve to current signatures, and aligns
  the three service-role drift rows (`complete_lesson_page`,
  `mark_notification_read`, `mark_all_notifications_read`) with actual ACLs
  without adding grants.

All final remediation closure recommendation items are implemented and
validated. The engineering remediation phase can be closed after the current
branch is reviewed and merged.

Latest focused validation for `VE-AI-003`:

```text
npm run typecheck
Result: PASS

npm run lint
Result: PASS

npm run test:unit
Result: PASS, 116 tests

npm run db:reset
Result: PASS

npm run db:types:local:check
Result: PASS

npm run test:db
Result: PASS, 7 files / 145 pgTAP tests

node scripts/supabase-cli.mjs test db --linked supabase/tests/database
Result: PASS, 7 files / 145 pgTAP tests

npm run build
Result: PASS

git diff --check
Result: PASS
```

Latest focused validation for `VE-TEST-003` cleanup:

```text
npm run typecheck
Result: PASS

npm run lint
Result: PASS

npm run test:unit
Result: PASS, 116 tests

npm run test:economic-integrity:local
Result: PASS

npm run test:e2e
Result: PASS, Playwright 5 passed

npm run test:remediation:local
Result: PASS; local db reset/replay, local type drift check, pgTAP
Files=7 / Tests=147, repository contracts, quiz XP concurrency regression,
organisation AI reservation concurrency regression, economic integrity
regression, and Playwright E2E 5 passed

git diff --check
Result: PASS
```

Latest focused validation for `VE-SEC-003` cleanup:

```text
npm run db:verify:local
Result: PASS; local db reset/replay, local type drift check, pgTAP
Files=7 / Tests=147

RPC ACL/classification mismatch query across anon/authenticated/service_role
Result: 0 mismatches

node scripts/supabase-cli.mjs db push
Result: PASS; applied 20260801172803_align_rpc_classification_service_role_acl.sql

node scripts/supabase-cli.mjs test db --linked supabase/tests/database
Result: PASS, 7 files / 147 pgTAP tests
```

## Phase 0A: Stop direct privilege escalation

```text
VE-SEC-001
VE-NOTIF-001
VE-XP-001
```

Goal:

```text
Authenticated learner ≠ trusted application code
```

---

## Phase 0B: Repair quiz trust model

```text
VE-QUIZ-001
VE-QUIZ-002
```

Goal:

```text
Learner cannot know answers or manufacture rewarded attempts
```

---

## Phase 1A: Build safety rails

```text
VE-TEST-001
VE-AUTH-001
VE-NOTIF-002
```

Goal:

Security boundaries become continuously enforceable.

---

## Phase 1B: Correct authoritative state

```text
VE-PROGRESS-001
VE-DATA-001
VE-API-001
VE-OBS-001
VE-DB-001
```

Goal:

One source of truth, validated inputs, typed persistence and observable failure.

---

## Phase 1C: Refactor major workflows

```text
VE-AI-001
VE-ARCH-001
```

Goal:

Durable workflows and explicit feature boundaries.

---

## Phase 2: Product and engineering sophistication

```text
VE-DEMO-001
VE-REC-001
VE-HARD-001
```

---

# 3. P0 RELEASE GATE

Do not consider the P0 remediation complete until all of these statements are true.

### RPC security

```text
Every SECURITY DEFINER function has an explicit classification.
Every client-executable privileged RPC verifies its caller.
Internal helpers are not client executable.
```

### XP

```text
A learner cannot choose an XP amount.
A learner cannot directly mutate XP balance.
Every XP change is attributable to a legitimate domain event.
```

### Quizzes

```text
A learner cannot read answer keys before answering.
A learner cannot create authoritative attempt snapshots.
A learner cannot determine question XP.
A learner cannot exceed canonical reward limits through forged calls.
```

### Notifications

```text
A learner cannot create arbitrary notifications.
A learner cannot broadcast.
A learner cannot run operational notification jobs.
```

### Tests

There must be automated regression coverage demonstrating each of the above with a learner session/JWT.

---

# 4. DATABASE SECURITY PRINCIPLES GOING FORWARD

Apply these rules to all new database work.

## Rule 1

Prefer:

```text
public business use-case RPC
```

over:

```text
public implementation helper RPC
```

---

## Rule 2

Every `SECURITY DEFINER` function must explicitly answer:

```text
Who may call this?
How is that checked?
Why does it need SECURITY DEFINER?
Which roles have EXECUTE?
```

---

## Rule 3

For every new privileged function explicitly issue appropriate:

```sql
REVOKE EXECUTE ... FROM PUBLIC;
REVOKE EXECUTE ... FROM anon;
REVOKE EXECUTE ... FROM authenticated;
```

before granting intended access.

Do not depend on implicit privilege defaults.

---

## Rule 4

Never accept authoritative values from the caller when the server can derive them.

Examples:

Bad:

```text
award_xp(user_id, 500)
```

Good:

```text
complete_quiz_question(attempt_id, answer)
```

---

## Rule 5

RLS is necessary but not sufficient.

Review:

```text
table privileges
column sensitivity
RPC privileges
SECURITY DEFINER behavior
views
service-role paths
```

together.

---

# 5. ENGINEERING DEFINITION OF DONE

A remediation ticket is complete only when:

* implementation is forward-migration safe;
* existing legitimate product behavior still works;
* authorization is enforced below the UI layer;
* tests reproduce the old failure/attack and prove it no longer works;
* typecheck passes;
* lint passes;
* build passes;
* relevant integration tests pass;
* no new silent catch/fallback behavior has been introduced;
* documentation is updated where architecture changed.

Do not mark tickets complete based solely on code inspection.

---

# 6. WHAT NOT TO DO

Do not:

* rewrite Project Ve from scratch;
* modify historical migrations to make the repository look cleaner;
* solve database authorization solely in Next.js;
* replace deterministic recommendation logic with an LLM;
* move everything into server actions and assume that makes it secure;
* introduce repository abstractions around every trivial query;
* split giant files into arbitrary smaller files without establishing ownership boundaries;
* silently preserve legacy schemas forever;
* keep magic demo values in live application paths;
* add generic utility RPCs that mutate XP, inventory or privileged state.

---

# 7. SUCCESS STATE

When this remediation is complete, Project Ve should have the following properties:

```text
The database distrusts the browser.

XP is ledger-backed and attributable.

Quiz rewards cannot be forged.

Quiz answers cannot be inspected before submission.

Privileged RPCs have explicit caller contracts.

Notifications cannot be abused as a broadcast channel.

Security controls fail closed.

Concurrent state changes are transactional.

Database types are generated.

External input is runtime validated.

Failures are observable instead of silently becoming empty data.

AI generation survives process interruption.

Progress has one canonical source of truth.

Demo and production behavior are explicitly separated.

Recommendation scoring uses the data Project Ve already collects.

Large modules are organized around domain ownership rather than accumulated history.

Critical invariants are continuously tested in CI.
```

That is the target.

Do not optimize for fewer lines of code.

Optimize for a system where an engineer can answer:

> "Who is allowed to change this state, through which use case, under which invariant, and what automated test proves it?"

without reading half the repository.
