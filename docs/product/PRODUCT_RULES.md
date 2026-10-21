# Omnave Product Rules

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

## 1. Product Promise

> You stay in control. Omnave removes the repetitive work.

Omnave is a user-controlled study workspace. Learners create, edit, organize, and review study materials manually. Omnave assists only when explicitly requested.

## 2. Core Governance Principles

1. **User Control First:** Nothing generates automatically. Uploading a file or creating a note never triggers an AI pipeline or consumes credits.
2. **Manual Work is Complete Work:** A manual note, flashcard deck, or quiz is a first-class, complete study artifact—not an incomplete input waiting for AI.
3. **No Hidden Costs:** Manual note creation, editing, reading, organizing, and conversion consume zero AI credits and execute no LLM calls.
4. **Explicit AI Generation:** Every AI operation requires explicit source selection, configurable settings, transparent cost estimation, and user confirmation before execution.
5. **Preserve Originals:** Uploaded original files remain immutable; learners work in an editable Markdown copy.
6. **Inspectable Sources:** AI artifacts always link back to the exact source note or document version that generated them.
7. **Study Activity Over Generation:** Learner progress reflects real study sessions, reviews, and recall attempts, not the volume of generated content.

## 3. Standard Information Architecture

The permanent navigation structure is:
`Home · Desk · Library · Progress · Profile`

- **Home:** Resumes active study context and provides quick actions.
- **Desk:** Primary workspace providing five consistent tool tabs: `Source/Note · Summary · Flashcards · Quiz · Tutor`.
- **Library:** Unified repository for finding and organizing all study artifacts.
- **Progress:** Tracks authentic learning activity, recall metrics, and study streaks.
- **Profile:** Account management, study preferences, and AI credit balances.
