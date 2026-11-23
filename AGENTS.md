<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Omnave Agent Workflow Rules

All agentic and paired development in this repository must adhere to the authoritative governance rules:

- **Product Rules:** [docs/product/PRODUCT_RULES.md](docs/product/PRODUCT_RULES.md) — Product promise, user-control rules, terminology, and no-unprompted-generation constraints.
- **Design System:** [docs/design/DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md) — Omnave identity, logo preservation, responsive layout, accessible focus, and reduced-motion behavior.
- **Engineering Rules:** [docs/engineering/ENGINEERING_RULES.md](docs/engineering/ENGINEERING_RULES.md) — Supabase RLS, additive migrations, Next.js conventions, TDD, and preservation of unrelated changes.
- **Study Desk Specification:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md) — Architectural source of truth.
- **Current Execution Roadmap:** [tasks/plan.md](tasks/plan.md) and [tasks/todo.md](tasks/todo.md) — Updated delivery order and recorded completion; read before starting a slice. [Offline platform requirements](docs/superpowers/specs/2026-11-13-offline-platform-requirements.md) hold provisional device targets and qualification gates. Older hosted plans do not establish offline support.

- **Architectural Compass (Graphify):** `graphify-out/graph.json` — Pre-computed codebase topology. Conserved context tokens: fetch target nodes explicitly via the map rather than re-reading adjacent layout folders.
- **Quality Gates (Agent-Skills):** Universal symlinks — Enforce the `/plan` lifecycle. Break assignments into isolated, atomic milestones with test-driven criteria before `/build auto` executions.
- **Code Brake (Ponytail Ultra):** Universal symlinks — Force aggressive minimalist implementation patterns. Stop unprompted dependency installations. Rely strictly on native Next.js, Supabase, and Web API capabilities.
