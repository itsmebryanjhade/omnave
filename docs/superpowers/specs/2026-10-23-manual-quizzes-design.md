# Manual Quizzes and Attempts — Design

> **Scope update — 2026-11-13:** This records the earlier hosted quiz slice. The [main specification](2026-10-21-omnave-study-desk-design.md) and [current roadmap](../../../tasks/plan.md) govern the local Library, offline scoring/self-grading, portable answer keys, and optional qualified local/cloud generation. Preserve existing manual question behavior and hosted content.

**Status:** Proposed for approval  
**Date:** 2026-10-23  
**Parent specification:** [Omnave Study Desk design](2026-10-21-omnave-study-desk-design.md), especially Sections 5, 6.4, 8, 10.2, 12, 13, and 15.

## Intent

Add a user-controlled manual quiz workflow to the main Study Desk. A learner can create a standalone quiz, write and order its questions, then take it and see an attempt result. Manual work remains free of AI calls and AI-credit usage.

## Goals

- Make **New practice quiz** a working Desk action and make the Quiz tab useful for notes and quiz workspaces.
- Let learners create and edit multiple-choice, true/false, and short-answer questions, including answers, explanations, difficulty, and order.
- Let learners take a quiz and see a clear result; short-answer responses are revealed for self-check so the app does not incorrectly mark valid wording wrong.
- Deliver a mock-backed frontend checkpoint first, then add the required backend and integrate in a later phase.
- Preserve existing lesson quizzes, their routes, and stored `materials.quizzes` without migration or behavior changes in the frontend phase.

## Non-goals

- AI question generation, source conversion, credits, quiz imports, matching/fill-in-the-blank, advanced grading, Library redesign, and global Progress redesign.
- Any hosted Supabase changes during the frontend checkpoint.

## Approaches considered

1. Adapt the existing lesson quiz engine. Reuses a playable interface, but ties Desk quizzes to lesson data and its existing progress behavior; rejected because manual Desk quizzes must be standalone and must not disturb legacy quizzes.
2. Add a separate Desk quiz flow, multiple-choice only. Smallest authoring surface, but too restrictive for the user-approved manual quiz goal.
3. Add a separate Desk quiz flow with multiple-choice, true/false, and short-answer. Selected: a modestly broader manual tool that remains isolated from the legacy engine. Short-answer is self-checked by the learner after the expected answer is revealed.

## Experience and boundaries

- The main Desk landing page opens a manual quiz editor from **New practice quiz**. A saved quiz opens in its workspace with the Quiz tab active.
- The author can add, edit, delete, and reorder questions; set the quiz title, question type, correct answer, optional explanation, and difficulty. Multiple-choice has editable options and one correct option; true/false has two fixed options; short-answer has one expected answer.
- Taking a quiz presents one question at a time. Multiple-choice and true/false are scored from the saved correct answer. Short-answer displays the expected answer after submission and lets the learner self-mark correct or incorrect. The result distinguishes learner self-checks from automatically scored answers.
- Existing note, flashcard, upload, and lesson-quiz routes keep working. The new quiz is an independent Desk artifact and does not require a note or uploaded source.
- Frontend phase uses mock data only and is reviewed in the main dashboard before backend work. Backend phase uses additive schema, authenticated ownership checks, and RLS; production deployment is a separate approval.

## Constraints and acceptance

- Follow the product, design, and engineering rules; light theme, Omnave identity, keyboard access, visible focus, 44px mobile controls, and reduced-motion behavior apply.
- No new dependencies, no unprompted generation, no replacement of legacy quiz data, and no commits unless separately requested.
- Frontend checkpoint is accepted when create/edit/reorder, validation, take/reveal/score, empty/saving/error states, and responsive layouts work with mock data; no visible action is a dead end.
- Backend and integration are subsequent phases after the mock checkpoint is reviewed.

## Builder calls

- The short-answer self-check is intentionally learner-scored; the app will not infer correctness with exact-string or fuzzy matching.
- The first version supports only the three selected formats; additional question types require a later design decision.
