# MVP Execution Plan — Valoric Web App

**Thesis:** Valoric is a project notebook that builds itself. You talk to it about what you're making, and it keeps track of everything — structured, visual, versioned, shareable. This kills the handoff problem: the document IS the project context.

**Failing gate:** A new user opens the app, describes what they're building, and within 60 seconds has a structured document they can explore, generate code from, and share as a link.

---

## Phase 1: Tests (Kernel Property Tests)

**Gate:** `node --experimental-strip-types --test tests/*.test.ts` exits 0

- [ ] 1.1 Write kernel property tests: replay(shuffle) == replay, undo correctness, stateAt
- [ ] 1.2 Write store tests: field bounds, commit flow
- [ ] 1.3 Write generation tests: prompt parsing, op building
- [ ] 1.4 Verify all tests pass

## Phase 2: UX Fix (Mom-Test Clarity)

**Gate:** App boots, new user sees clear intro, can place nodes, sees labeled canvas

- [ ] 2.1 Studio canvas: show node labels, click to select, clear empty state
- [ ] 2.2 Golem empty state: clear examples, better onboarding
- [ ] 2.3 Fix code generation: real Next.js starter (not card display)

## Phase 3: Persistence (API + Prisma)

**Gate:** Projects save to database, survive browser clear, load on another device

- [ ] 3.1 Prisma models: Project, DocumentEvent
- [ ] 3.2 GraphQL SDL + services: saveProject, loadProject, listProjects
- [ ] 3.3 Web app uses API instead of just localStorage
- [ ] 3.4 Migration + db push

## Phase 4: Sharing

**Gate:** Generate shareable link, public read-only view

- [ ] 4.1 Share link generation
- [ ] 4.2 Public read-only route

---

## Current Stage: Phase 1 ✅ (46 tests passing) → executing Phase 2
