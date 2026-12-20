# Phase 5.1 · Appeal extraction and formal applications
Supabase UNIFLOW AI uniflow-ai v6 is active and matches the local bundle. Core workflow, accounts, permissions, RLS and existing snapshots unchanged. The previous start-of-message regex took precedence over a valid AI subject. src/services/appealFields.ts now grounds normalized model terms in the message and extracts bounded course phrases and unambiguous dates for both supabase/ai.ts and src/services/analysis.ts. src/shared/ai.ts no longer merges local appeal guesses after successful analysis. Review in src/pages/Create.tsx and src/locales/ai.ts uses localized category names and separate AI/fallback labels. src/services/university.ts builds the formal body from corrected fields and honors explicit edits. Classification cache version bumped.

Passed npm run test:ai, node tests/ai-handler.mjs, node tests/backend.mjs, node tests/backend-browser.mjs, node tests/student.mjs, npm run check and npm run build (existing chunk-size warning). New coverage in tests/ai.mjs, backend-browser.mjs and student.mjs. Synthetic browser test with intercepted Auth and mocked Responses used the exact reported input. Verified Biokimya, localized explanation, missing date, downloaded Unicode PDF dated 11.12.2026, manual edit, corrected subject and date, SİMA demonstration, original message and submitted snapshot. No live model result confirmed for the new prompt. Next use a verified student session on http://localhost:3000/new to analyze “men imtahandan aldigim baldan naraziyam biokimya fenninden yeniden yoxlanilmasini isteyirem” and confirm Biokimya and only the date missing. No submission needed.

# Phase 5 · Integration
Core Phase 4 manually verified by user. Supabase nadir / UNIFLOW AI now has uniflow v6 and uniflow-ai v4, migration uf_ai_limits_topics, server-controlled Responses with strict schemas, service-only rate gate, scoped FAQ tags, manual staff drafting and admin analysis. No credentials in frontend. Live minimal probe and synthetic tests succeeded, with a missing subject fixed by a local literal check. Live unauthenticated 401, rollback gate tests and node tests/ai.mjs passed. 
Live test scope was a minimal availability request plus a server-side synthetic fixture using the real Responses API. Six AZ/EN/RU classifications, four housing price variants, one excluded dispute, fee reply and admin recommendation tested. Approx. 2,511 input and 576 output tokens. A second temporary harness deployment was blocked. Final function uses Supabase Auth only. Literal course fallback, stricter privacy filter and optional formal inquiry sentence tested offline. Live SQL rollback also confirmed tag write, visibility and transfer scoping.
 
AI implementation lives in supabase/ai.ts, ai-handler.js, build.mjs, migrations/20261220062041_uf_ai_limits_topics.sql, src/shared/ai.ts, shared/types.ts, services/model.ts, pages/Create.tsx, locales/ai.ts + index.ts, staff/assistant.ts + Groups.tsx + Work.tsx and admin/Overview.tsx. Only authenticated calls use Responses. OPENAI_MODEL defaults to gpt-5.4-mini. 6 requests/minute, 50 per account/day and 200 total/rolling day, per-account cache 24 hours. No local demo upload. Manual groups use up to 16 eligible general dormitory questions per click for price, eligibility or opening date. Staff review required. Sensitive text and prompt filtering is best effort. Approved templates keep formal appeals and placement documents deterministic. SIMA and isolated demo stay simulated.

Tests include npm run test:backend, npm run test:ai, node tests/ai-handler.mjs, node tests/backend-browser.mjs (intercepted Auth and Edge), npm run check, npm run build, npm test. Servers npm run dev (3000 live) and npm run demo (5173 isolated). All seven demo suites passed, including 37 concurrent claims and all admin checks. tests/staff.mjs now schedules an invitation for 13:00 Baku to avoid a clock-dependent clash with the existing 15:00 fixture. No assertions removed. TypeScript, build (large chunk warning), bundled backend, AI unit, handler and intercepted multi-role browser tests all passed. Browser coverage includes fallback, prefill, grouping action, draft acceptance without sending and leadership refresh. Deployed v4 matched the local bundle and rejected unauthenticated POST with 401. No live signed-in user was exercised end to end. Next rehearse /new → /staff/groups and /staff/requests → /admin/ai-insights with authorized accounts on port 3000. Do not reset data.

# Phase 4 · Employee save fix
Three live saves failed SQLSTATE 21000 at the unrelated settings write. Applied uf_staff_persistence to skip that branch for staff and qualify the settings singleton. Edge v4 active. Staff saves require a separate confirmed, unlinked Auth identity without an enrolled student profile. Frontend checks refreshed server data before success. Tests/employee.sql rollback in Supabase passed UUID, membership, role, deactivation and privilege checks. Isolated browser creation, reload and staff login passed. Real employee login still needs a verified staff account and a new admin save. Existing student and administrator preserved.

# Phase 4 · Profile save fix (supersedes account status below)
Initial super administrator verified and bootstrapped. Do not repeat bootstrap. Two live profile writes rolled back with SQLSTATE 21000 under PostgREST safeupdate. Applied uf_scope_revision_update to qualify the single revision row in uf.uf_commit. No RLS or account changes. Profile editor verifies server readback and no longer reports a file quota on live save failures. TypeScript, service-role rollback insert/update/read and isolated Edge browser save/reload/new login passed. MCP SQL cannot load safeupdate directly. Next verify the student's own retry through the live API without logging personal details.

# UniFlow · Phase 4 · Backend installed, live acceptance pending

The only target is nadir / UNIFLOW AI. Use npm run dev at http://localhost:3000/ for Supabase. /login, /staff/login and /admin/login are separate entry points. npm run demo on http://localhost:5173/ keeps the previous isolated local implementation and all local records. Never import local data automatically. .env.local is ignored and contains only the project URL and publishable key. No Phase 5, Vercel, commit or push.

## Exact continuation

The last live check found zero registered accounts. The initial administrator must first register on port 3000 at /login, verify the email, and leave the student profile blank. Obtain the owner's explicit verified email or Auth UUID. Recheck the exact matching confirmed, non-deleted auth.users row, no student profile and no existing super. Only then use the operator-only uf.bootstrap(account UUID, requested text) via the authorized Supabase MCP for the specified 'super' account. Never promote a first user automatically. The same procedure with 'lead' requires a separately approved verified unused account. Never store credentials here. Sign out and enter /admin/login after role changes.

For employees and department managers use verified accounts without student profiles. A super administrator links the exact email from /admin/staff, selects department and role, supplies a reason and confirms. The transaction refuses unverified, conflicting or enrolled student identities. Admin editing links pre-registered identities and does not send email invitations. Students verify then save the complete profile before submitting. Student number is immutable on profile edits. Use one test identity per role and independent contexts. Confirm sign-up, recovery redirects, protected login/logout, separate-device request and response synchronization, live file reads and denial, claim races, administrative provisioning and dormitory capacity before final approval. No authorized live test users were supplied. Do not create fictional live users.

## Applied changes

- Five versioned MCP migrations in supabase/migrations. uf_foundation, uf_transactions, uf_monitor, uf_isolation and uf_actor_check. 26 private RLS tables in uf, 1 public uf_revision containing only a change counter. No client grants on private tables or privileged RPCs. Public Realtime update triggers authorized refetch. Private Storage bucket uf-private blocks direct client access. Five-minute signed links come from the server after access checks.
- The uniflow Supabase Edge Function v3 validates bearer tokens via Auth.getUser before service-only RPC access. Platform JWT checking is disabled in favor of this in-handler check. Role and department come from trusted records. Server executes existing rules in a fresh per-request memory adapter. Atomic revision check, actor guard, write history, normalized events/history/messages/notes/meetings/invitations and profile/assignment constraints. Request snapshots and settings use JSONB. Database cron uf-monitor runs every minute for idempotent escalation and pending invitation expiry. 12 successful runs observed. The live capacity starts at eight with no synthetic occupancy.
- Entry points supabase/handler.js, workflow.ts and build.mjs. npm run edge builds ignored supabase/index.js for MCP upload. Rebuild and redeploy after any server rule change. Browser code uses src/shared/remote.ts and database.types.ts, src/components/LiveLogin.tsx, main, services/model, shared policy/repository, student pages and profile, staff actions/people/layout/booking/overview and admin access/store/layout/management. Dependencies, scripts, localization, .gitignore and .env.example updated.
- Prototype limits include global revision contention, full server snapshot reads, possible unreferenced private uploads on failed commits, client-generated PDFs and a tab session with refetch on focus, reconnect and periodic fallback. No independent verification of academic enrollment. AI and SIMA remain demonstrations. A future scaling review should narrow reads and reduce global contention.

## Verification

- npm run check and npm run build passed. Main and PDF bundle size warnings. No lint script. npm test passed all seven demo Edge browser suites including 37 claim races. npm run test:backend passed isolated Edge bundle tests for permissions, claim, transfer, reassignment, notes, feedback, housing, grouped replies and duplicate prevention.
- node tests/backend-browser.mjs passed four isolated browser contexts with intercepted Auth and Edge HTTP, including claim/response/closure and logout. It uses a manual refetch and does not prove live Realtime. Live anonymous access returned 401 for uniflow, both RPCs and the revision table. No private object was opened. Public Auth settings reported email signup and verification enabled.
- tests/backend.sql passed through MCP in a rollback-only transaction. Covered cross-student and department denial, elevation denial, leadership write denial, stale claim, overbooking, deadline escalation, expiry and idempotence. Zero persisted users or requests after rollback. No actual live authenticated end-to-end run. Security advisor reported two warnings for the separate public.rls_auto_enable function and an RLS-without-policies informational finding. Direct EXECUTE privileges on both UniFlow RPCs denied to anon and authenticated.
- Historical notes below describe demo behavior, not live credentials.

# UniFlow · Phase 3.1 · Targeted corrections ready for review

Use http://localhost:5173/admin/login. Phase 3 accounts and routes below remain valid. No storage migration or reseeding is required. Keep the manually loaded 240 records intact.

- Blank and legacy UniFlow university settings resolve to Bakı Dövlət Universiteti on read. Preserve custom names. UniFlow remains the platform brand. Localized form headings, field choices and audit descriptions.
- AI insights show the top three recurring issues by selected submission cohort, separate priority and trend, and grouped impact. Demo priority is high for overdue topics, medium for at least three other requests and low otherwise. Reduction is (grouped replies minus distinct recorded official batches) divided by grouped replies. No replies means no percentage.
- Status 4 awaits closure and remains open for overdue checks. Unresolved workload excludes status 4 and closed records. Unassigned and assigned unresolved items form separate subsets. Recommendation weights apply only to unresolved cases.
- Staff inventory and administration share a reservation predicate. Legacy workflow holds without a current pending or accepted invitation are counted separately by actual stage. No inferred acceptance, releases or automatic closures.
- Changed src/admin/{Admin.tsx,Manage.tsx,Overview.tsx,metrics.ts,text.ts,style.css}, src/staff/{Overview.tsx,actions.ts,context.tsx,people.ts,words.ts}, tests/admin.mjs and this checkpoint.
- npm run check, npm run build and npm test passed (seven Edge suites including 37 concurrent claims, routing, leadership restrictions, Unicode reports and responsive layouts). Isolated checks reproduced 8 total, 5 occupied, 2 other holds, 1 available. Verified 37 replies in one operation saved 36 actions (97.3%), dynamic filter changes and retention of 240 test fixtures. Main and PDF chunk warnings persist.
- Next step is manual review of /admin/ai-insights and /admin/dormitory in the existing browser. The actual user profile was not accessed. Test records were isolated. Stop before Phase 4.

# UniFlow · Phase 3 · Ready for local review

Run npm run dev on http://localhost:5173/. The student portal uses / and staff use /staff/login. Administration is lazy loaded at /admin with a dedicated /admin/login. Expand DEMO or type the demo email and any fictional password of 6+ characters. Only the email can be remembered. SessionStorage ufAdmin is separate from staff and student sign-in.

- University Leadership (leadership@example.com) has read-only aggregate access to /admin/dashboard, /admin/ai-insights, /admin/analytics, /admin/satisfaction, /admin/dormitory and /admin/reports. No employee-level reports, student correspondence, documents or restricted audit data. Recent escalations are grouped by Baku date.
- Super Admin (director@example.com) additionally has /admin/requests, /admin/departments, /admin/staff, /admin/students, /admin/categories, /admin/routing, /admin/deadlines, /admin/escalations, /admin/audit-logs and /admin/settings. Reasons and confirmation apply to exceptional interventions. No public admin links.
- Settings DEMO adds up to 240 deterministic UNI-DEMO records in development. Repeated loading skips existing IDs. Confirmed removal is scoped to executiveDemo records. Keep existing manual data. The historical 37-question batch represents 36 separate actions avoided.
- Shared tickets, reservation inventory, staff directory and ufPolicy drive analytics, onboarding, suspension, routing, deadlines, escalation, category rules and audit history. Preserve original deadlines on transfer. Placement remains availability based. Only supported fields and workflows are offered. SİMA eligibility follows the workflow. Housing document instructions must never solicit medical records.
- Dashboard comparisons use submission-date cohorts and current outcomes, with an equally long prior period. Semester presets assume February and September starts. Workload flags and AI recommendations are demo rules. Reports use aggregate data, CSV escaping and Unicode PDF output.
- Fixed sidebar sizing inherited from public navigation, appeal commission destination p0, typed password lookup and localized label. Verified both routing simulation and actual new student repository submission to p0.

## Phase 3 files

src/admin/{access.ts,Admin.tsx,Manage.tsx,metrics.ts,Overview.tsx,store.ts,style.css,text.ts}, src/shared/{policy,types,repository}.ts, src/services/model.ts, src/main.tsx, src/locales/index.ts, src/pages/{Account,Create,Residence,Tracking}.tsx, src/staff/{actions,assistant,people,seed}.ts, src/staff/{Staff,Booking}.tsx, package.json, tests/admin.mjs and PROJECT_PROGRESS.md. Original tree untracked. No commit or push.

## Final checks and continuation

npm test passed all seven isolated Edge suites (student, residence, conditions, staff, claims, refinement, admin). Includes 37 claim races, live cross-tab updates, role guards, staff lifecycle, capacity, deadlines, audit, aggregate privacy, duplicate fixture loading, selective removal, CSV and Unicode PDF, typed login and logout. All 16 admin pages checked for viewport overflow in AZ/EN/RU at 1920, 1440, 1366, 1024, 768 and 390. Desktop and mobile dashboard visually reviewed. npm run check and npm run build passed. Main and PDF chunks exceed 500 kB. No lint script.

Next step is manual Phase 3 review in separate tabs. Rehearse both roles, compare periods, test routing in the simulator, review exports and check native printing. Native print dialog, other browsers and every combination of settings remain unverified. Browser storage has quota limits. Mock guards and logs are client-controlled. Escalation uses the responsible manager level and runs while the app is active. Future backend enforcement, durable logs, scheduled jobs and real AI are deferred. Stop here pending approval.

Historical notes follow.

# UniFlow · Phase 2.1 checkpoint

Staff refinements implemented locally. Ready for manual review. No Phase 3, deployment, production authentication, external AI or database integration. The original Git tree was entirely untracked with no staged changes. Preserve these files and all existing browser data.

## Architecture and scope

React, TypeScript, Vite, React Router, i18next, shared browser storage and pdf-lib with embedded fonts. The separate /staff entry loads the staff module. Staff identity is scoped to sessionStorage. Web Locks serialize writes, localStorage holds requests and IndexedDB holds revision metadata. A parent revision permits recovery if navigation interrupts the final IndexedDB commit. Storage events synchronize tabs. Local data can be inspected and altered outside the app. The mock cannot enforce real identity, database authorization or multi-device sync.

## Phase 2.1 changes and rules

- New means open, unassigned and at first intake (0, 10) or routed for initial processing (1). In progress means open and assigned. The full open unassigned queue includes wait-listed cases. New is a subset of that queue. A fresh housing seed gives 39 new, 43 unassigned, one assigned. Completed/resolved includes statuses 5, 19, 22. Withdrawn 21 is archived. Overdue and due within 12 hours overlap open statuses. Unanswered means the latest message on an open case came from the student. Trends use Baku submission days. Recent activity uses updatedAt.
- Linked KPIs and SVG daily trends, category donut, status bars, selected-period performance, manager team comparison and optional 1–5 satisfaction data. Removed the previous cross-department pressure calculation. Each manager receives only authorized cases and rating values without written comments. Staff actions require the staff route and a valid available account, correct department and ownership or manager permission. Notes stay separate. Legacy records only show stored facts. UF-1073 has no student profile and retains the original demo queue.
- History items now support department. Messages support department for separate Unicode official PDFs. Do not infer earlier departments from the current destination. Preserve the original application and overall deadline through all actions. Completed summaries retain that date in expandable details. Placement has no artificial deadline.
- Response editor previews local suggestions without sending. Groups use allow-listed general housing questions. Review, selection across pages, exclusion/restoration, confirmation and optional completion are explicit. Activity.batch and count preserve per-case history and produce one sender notification. Previously 37 claims plus 37 replies minus a disappearing suggestion produced 73 extra notifications. Self events are suppressed. Read state remains per account.
- Invitation history stores state, sent, until and changed. The shared invitationValidityHours setting is 48 hours for DEMO only. Declines, expiry and cancellation release the reservation once and return to stage 12 with a new entry time. Accepted places persist regardless of the meeting date. Existing invitations with no recorded validity are not retroactively expired. Occupied + pending + available equals total. The base demo capacity is eight with five occupied, with separate allowance for historical scenario fixtures. No official priority ranking has been provided. Staff review declared circumstances manually. No automatic placement.
- Meetings retain their prior slots when rescheduled. Schedule.phase distinguishes planned, confirmed, held, postponed, absent and cancelled. Conflicts within 30 minutes check employee, student and location. Meeting time and invitation response validity are independent. Initial meeting and interview must be recorded held before progression. Future meetings require explicit development-only simulation. Health confirmation is a staff demo action after the initial meeting and before the interview. Checklist only, no medical uploads. The monthly payment remains 75 AZN.
- Feedback stores one optional rating and comment per completed request, independent of its outcome. Feedback is never sent to other students. The student interface only received workflow integration and data corrections.

## Demo

Use separate tabs on the same localhost origin. Student demo Aylin Məmmədova (BDU-240168). At /staff/login expand DEMO and use Load examples once and select an account. This adds missing LAB records without resetting existing examples.

| Department | Employees | Manager |
| --- | --- | --- |
| Applied mathematics | Nigar Əliyeva, Murad Rzayev | Elvin Məmmədov |
| Accommodation | Leyla Hüseynova, Sara Həsənova | Kamran Quliyev |
| Exchange | Aysel İbrahimova, Lalə Qasımova (unavailable) | Tural Əliyev |
| p0 | — | Rəna Osmanova |
| p6 | — | Arif Səlimov |

Submit an appeal as Aylin and claim it as Nigar. Send an official reply and complete it. Review /staff/groups/fee as Leyla for 37 questions on a fresh seed. Check LAB-038 under /staff/overdue as Elvin. Load /?residenceDemo=load as the student and invite UF-DEMO-12 as Leyla from /staff/waiting-list. LAB examples stay hidden from the student.

After inviting, accept in the student tab. Use the explicitly marked simulation for a future initial meeting. Advance to the checklist, confirm demo documentation, schedule and record the interview, then record the outcome, referral, accounting, contract and placement. Never use real personal or medical data.

## Files changed in Phase 2.1

- PROJECT_PROGRESS.md, package.json
- src/main.tsx, src/style.css, src/pages/Tracking.tsx
- src/components/{Outcome,RequestActions,ResidenceStatus}.tsx
- src/services/{model,scenarios,university}.ts and src/shared/{repository,types}.ts
- src/staff/{Booking,Charts,Groups,LocalDate,Notifications,Overview,Staff,Work,context}.tsx
- src/staff/{actions,assistant,people,seed,words}.ts and src/staff/office.css
- tests/{student,staff,claims,refinement}.mjs

## Verification and continuation

Run npm run dev on port 5173, npm run check, npm run build and npm test. No lint script. Edge Playwright suites use isolated contexts. Individual suites run with node tests/<name>.mjs. TypeScript and build passed with a large chunk warning. Final npm test passed all six suites (student, residence, conditions, staff, claims, refinement). Covered SIMA, application snapshot, four-page PDF, privacy of the separate Unicode response PDF, transfer and deadline preservation, all six KPI links, 37 competing claim pairs, escalation acknowledgement, 37 grouped replies, selective delivery, acceptance, decline, expiry, meeting gates, reservations, vacancies, feedback, three languages and widths 360–1920. The tests now expand historical deadlines and grouped pages, and distinguish 39 new from 43 unassigned. Additional Edge checks passed for invalid/valid date entry, daily chart navigation, draft preview/accept/restore without sending, persistent read-all, group page versus all selection and cancellation. Fresh Leyla badge stayed 46 before and after reload with one summary linking to the 37 recipients. Visually reviewed desktop dashboard, detail and waiting list plus mobile dashboard. Native print output was not tested. The development server was left running at http://localhost:5173/.

Next step is a manual demonstration rehearsal, especially on existing historical records. Review the 48-hour validity, return-to-queue rule and 30-minute collision window. Do not reset demo data. Await approval before any further phase.

Only Edge has been tested. Printing requires the browser's PDF viewer. Timed events are evaluated while the app runs, on focus and periodically. Future backend work will need authenticated identities, row-level access policies, staff-only notes, transactional capacity/claim constraints, durable idempotency and scheduled expiry and escalation jobs. Do not start that work before approval.
