@AGENTS.md

# Claude Code workflow for Omnave

The shared repository rules above are authoritative. Load these two base workflows at session startup:

@.agents/skills/using-agent-skills/SKILL.md
@.agents/skills/ponytail/SKILL.md

## Select skills before doing the work

- Before planning, implementation, debugging, or review, select the relevant installed skills and invoke them with the Skill tool. If that tool is unavailable, read the corresponding `.agents/skills/<name>/SKILL.md` and follow it directly.
- Project skills are discoverable under `.claude/skills/`; those folders link to the canonical `.agents/skills/` files. Keep one source of truth rather than copying skill bodies.
- State the selected skills briefly when starting an assignment. Load only the skills the task needs and their required references; reuse instructions already loaded in this session.
- Implementation uses `incremental-implementation` and `test-driven-development`; add `frontend-ui-engineering` for interfaces, `api-and-interface-design` for APIs, and `security-and-hardening` for auth or sensitive data changes.
- Bug fixes use `debugging-and-error-recovery` and `test-driven-development`. Browser behavior uses `browser-testing-with-devtools` with the tools actually available. Reviews use `code-review-and-quality`; planning or documentation uses its matching skill when needed.

## Continue the existing work

- Read `tasks/plan.md`, `tasks/todo.md`, and the assigned task in the linked detailed plan. Preserve completed work and follow the current roadmap; do not restart the transformation or implement unassigned phases.
- Check the working tree and read relevant existing code before editing. Respect the agreed Codex/Claude file ownership; flag overlapping edits and continue independent work where possible.
- Keep changes minimal, preserve unrelated edits and user data, and follow the user's current instructions over generic skill examples. Do not commit, push, deploy, install dependencies, apply hosted SQL, or discard work unless explicitly authorized.
- Run focused checks and the required completion gates. Repeat checks when code changes or an unresolved failure justifies it. Record actual results and missing verification; a browser/tool blocker needs a concise handoff rather than repeated blind attempts.
- Report the changed files, verification, and remaining gaps concisely. Keep roadmap updates within the agreed ownership.
