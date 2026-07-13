@AGENTS.md

# CLAUDE.md — VCP Frontend (vcp-frontend)

## What this is

Next.js (App Router) frontend for the NPP Verified Communications Platform. Serves
both the authenticated communicator/admin app and the public, no-login verification
portal from one codebase. See `../files/vcp_prd.md` (PRD) and
`../files/NPP_VCP_TRD_v0.1.md` (TRD) for full requirements.

## Stack & layout

- Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, pnpm.
- Sibling backend repo: `../vcp-backend` (NestJS API on `http://localhost:5001`, global `/api` prefix).
- shadcn/ui (Radix, `base-nova` preset, Lucide icons) in `src/components/ui`.
- Generated API client: `src/lib/api/generated/` (Orval).

## Commands

- `pnpm dev` — dev server on :3000
- `pnpm build` / `pnpm start`
- `pnpm lint`
- `pnpm gen:api` — regenerate the API client from the backend spec (backend must be running)
- `node screenshot.mjs <url> [label] [flags]` — design screenshot loop (setup doc §3)

## Conventions (non-negotiable)

- No `any`; keep `tsc --noEmit` clean.
- **Design system: shadcn/ui.** All UI uses its tokens. NPP brand palette (from
  newpatrioticparty.org) lives in `src/app/globals.css`:
  - `--brand-blue #193CB8` (primary), `--brand-red #E7000B` (party accent / alerts),
    `--npp-navy #0F172B` (ink), `--success #15803D` (VERIFIED GENUINE). Dark mode tuned.
  - Use token classes (`bg-primary`, `text-brand-red`, `bg-success`), never one-off hex/px.
- **No generic AI-default UI**: no indigo/violet gradients, glassmorphism, emoji icons,
  or lorem ipsum. Match the NPP visual reference (Section 3 screenshot loop) or ask.
- **Screenshot workflow for every visual task.** Reference shot: `screenshots/shot-npp-home.png`.
  Delete stale screenshots before starting a new visual task. `screenshots/` is git-ignored.
- **API client is Orval-generated** from vcp-backend's OpenAPI spec (`/api/docs-json`) into
  `src/lib/api/generated/`. Never hand-write API types or fetch calls; never edit generated
  files (wiped by `clean: true`). A wrong shape means a wrong backend annotation — fix it there,
  then `pnpm gen:api` with the API running. Auth + `{ success, data }` envelope unwrap live in
  `src/lib/api/mutator.ts` only.
- Forms: React Hook Form + Zod. Server state: TanStack Query (via generated hooks). UI state: Zustand.
- Accessibility baseline: semantic HTML, labelled inputs, visible focus, adequate contrast, keyboard nav.
- The public `/verify/[id]` page is the highest-traffic, most-screenshotted surface — keep it
  SSR/cacheable and dependency-light (PRD FR-16/FR-19).

## Product-specific

- Communication IDs are the thing users type into the portal — random, non-sequential.
- Verification results are jurisdiction-scoped (issuer + scope), not just genuine/fake (FR-20).
- Distribution is click-to-share only: build `https://wa.me/?text=...` client-side. The app
  never sends via WhatsApp Business API.
- The fixed verification line and verify domain come from a single env value
  (`NEXT_PUBLIC_VERIFY_ORIGIN`) — a future custom domain is one change (TRD §11).

## Text generation

- No em-dashes (—) anywhere in generated code, comments, or docs.
