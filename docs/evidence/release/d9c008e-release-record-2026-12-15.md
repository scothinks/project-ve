# Release record: `d9c008e` on Vercel production

Tracking: [#61](https://github.com/scothinks/project-ve/issues/61). Recorded
15 December 2026. This record pins the deployed revision, compares it with the
hosted database, and states the release and rollback order. It does not
authorise a deployment, rollback or migration.

## Identity

| Item | Value |
| --- | --- |
| Environment | Vercel production, `project-ve.vercel.app` |
| Source | `main@d9c008e61654bbdfe40cdddde6884abbfb39db8b` (merge of PR #142) |
| Vercel deployment | `dpl_E9WrbdFzA8jSuK6uXpLJXa2wKFQC`, READY, created 2026-09-12T16:50:22Z |
| GitHub deployment | Production deployment 6412059986 (matched by hosted qualification) |
| How it was deployed | Automatically, when PR #142 merged to `main`. No hosted release authorisation was recorded beforehand. |
| Rollback candidate | `fcb375f` (PR #111), `dpl_JBovE882iihjBDChxXuLRH5g1ALK`, created 2026-09-12T12:45:22Z |
| Migration manifest | 225 files in `supabase/migrations`, latest `20260912160000_welcome_progress_notifications.sql`, Git tree `c850e687949140bbe1149cfb50dc2fb3e923a0fc` |
| Committed types | `types/database.ts`, Git blob `70a24d5ff926368b83b3e75b83d266e5a30208a8` |
| CI on this revision | [run 34706442358](https://github.com/scothinks/project-ve/actions/runs/34706442358): `app`, `database-types` and `remediation-local` passed |

## Hosted comparison

**Migration ledger.** [Run 49433519885](https://github.com/scothinks/project-ve/actions/runs/49433519885)
inspected the hosted ledger from the `d9c008e` checkout and passed. All 225
local versions are applied, with no missing and no remote-only versions. The
AI-authoring recovery function definition and its access (service role only) are
compatible. Runs 49436765394 and 49437288601 repeated this result.

**Generated types.** Hosted generation ([run 49436765394](https://github.com/scothinks/project-ve/actions/runs/49436765394),
[run 49437288601](https://github.com/scothinks/project-ve/actions/runs/49437288601))
was compared with the committed types. No declared-schema drift was found. All
differences fall into two groups:

1. Generator presentation: `ComputedFields: never`, `NonNullable<Json>` for
   NOT NULL json columns, and `Args: Record<PropertyKey, never>` for functions
   without arguments. `scripts/database-types-normalize.mjs` now ignores exactly
   these, with a unit test showing that real nullability, argument, computed-field
   and column changes still fail.
2. Nine relationships that the local superuser generator infers through
   `public.learner_lesson_page_references` are absent from hosted output. That view
   reads `private.published_lesson_pages`, from which every API role is revoked;
   the likely cause is that the hosted generator cannot inspect it. These
   relationships are inferred, not foreign-key constraints, and the only
   application use of the view (`features/learning/data/course-card-data.ts`)
   filters it without embedding.

Because of the second group, a byte comparison of hosted types cannot be a passing
gate. Hosted schema parity rests on the ledger audit. See `docs/testing.md`.

**Forward replay.** The hosted ledger equals the release manifest, so this release
has no pending migrations to replay forward. The complete migration set was
replayed from empty on the exact revision in CI run 34706442358: `database-types`
(reset plus local type parity) and `remediation-local` (pgTAP, repository,
concurrency, economic-integrity and browser suites). A replay on a copy of hosted
data was not performed. It is required for the next release that has pending
migrations: use an isolated Supabase branch or a restored copy, never the shared
or hosted database.

## Discrepancies

1. Production was updated by merge without a recorded release decision. Merging
   to `main` deploys production directly, so a migration a release depends on must
   be applied before merge. Gate enforcement is tracked in #64.
2. Hosted types are not byte-comparable with locally generated types (above).
3. Workflow evidence artifacts expire after 30 days and cannot be downloaded from
   agent sessions. The results summarised here are the durable record.
4. The repository-level `SUPABASE_ACCESS_TOKEN` was invalid until it was replaced
   on 15 December 2026 (blocked run 49429097834).

## Ordered release plan (next release)

1. Pin the reviewed revision and its migration manifest. Confirm CI passes on it.
2. Classify each pending migration. Allow only expand-style changes that the
   currently deployed application tolerates. Rehearse forward replay on an
   isolated representative copy.
3. With explicit approval, apply migrations to hosted, then rerun the ledger
   audit until it reports no pending versions.
4. Merge to `main`, which deploys production. Record the Vercel deployment ID.
5. Dispatch Hosted AI Authoring Qualification with the deployed SHA, then run the
   account-based hosted smoke (#62).
6. Record the result here or in a new release record, and update tracking.

## Rollback plan for `d9c008e`

Roll back the application only, using Vercel instant rollback to
`dpl_JBovE882iihjBDChxXuLRH5g1ALK` (`fcb375f`). Do not roll back the schema.
The only migration added after `fcb375f`, `20260912160000`, re-creates
`public.service_claim_welcome_progress` with the same signature, return shape and
service-role-only access, and only adds a notification. `fcb375f` calls the same
function, so it runs against the current hosted schema. After a rollback, sample
awards continue to notify, which is acceptable. Never delete XP ledger or
notification rows as part of rollback. After rolling back, rerun hosted
qualification with `expected_sha=fcb375f484e1f1419d337b656170d3c3b73468eb`.
This rollback has been analysed but not rehearsed.

## Owner decision and live checks

On 15 December 2026 the owner accepted `d9c008e` as the release and kept it
live. Live-release checks without login ([run 49439768134](https://github.com/scothinks/project-ve/actions/runs/49439768134)
plus live fetches) confirmed:

- every required production environment variable (names only);
- live login, manifest and icons;
- the retained rollback target;
- the hosted site URL and callback redirect.

They found three follow-ups: hosted CAPTCHA disabled (#143), no custom SMTP
(#144), and auth/header hardening (#145). The account-based hosted smoke remains
with #62 and #102.
