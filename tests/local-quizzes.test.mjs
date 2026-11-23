import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_LOCAL_QUIZ_QUESTIONS, buildQuizAttempt, normalizeQuiz } from '../features/desk/storage/quizLogic.ts';
import { applyVersionedSave } from '../features/desk/storage/studyModel.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const mc = (n, over = {}) => ({ id: id(n), type: 'multiple-choice', prompt: `Q${n}`, options: ['a', 'b'], correctAnswer: 'a', explanation: '', difficulty: 'moderate', ...over });
const tf = (n) => ({ id: id(n), type: 'true-false', prompt: `TF${n}`, options: ['true', 'false'], correctAnswer: 'true', explanation: '', difficulty: 'easy' });
const sa = (n) => ({ id: id(n), type: 'short-answer', prompt: `SA${n}`, options: [], correctAnswer: 'cell', explanation: 'because', difficulty: 'hard' });
const quiz = { id: id(100), workspaceId: id(101), title: 'Bio', version: 2, updatedAt: '2026-11-13T00:00:00.000Z', questions: [mc(1), tf(2), sa(3)] };
const NOW = '2026-11-14T00:00:00.000Z';
const newId = () => id(900);

test('a quiz is normalized to a trimmed title and keeps its questions in order', () => {
  const out = normalizeQuiz({ id: id(100), title: '  Bio  ', questions: [sa(3), mc(1)] });
  assert.equal(out.title, 'Bio');
  assert.deepEqual(out.questions.map((q) => q.id), [id(3), id(1)]);
});

test('invalid quizzes are rejected with the hosted error code', () => {
  const base = { id: id(100), title: 'Bio' };
  const bad = [
    { ...base, title: '' }, { ...base, questions: [] }, { ...base, questions: 'x' }, { title: 5, questions: [mc(1)] },
    { ...base, questions: [mc(1), mc(1)] }, { ...base, questions: [{ ...mc(1), id: 'nope' }] },
    { ...base, questions: [mc(1, { prompt: ' ' })] }, { ...base, questions: [mc(1, { options: ['a', 'a'] })] },
    { ...base, questions: [mc(1, { correctAnswer: 'z' })] }, { ...base, questions: [tf(2)].map((q) => ({ ...q, options: ['false', 'true'] })) },
    { ...base, questions: [sa(3)].map((q) => ({ ...q, options: ['x'] })) }, { ...base, questions: [mc(1, { prompt: 'x'.repeat(4001) })] },
    { ...base, questions: Array.from({ length: MAX_LOCAL_QUIZ_QUESTIONS + 1 }, (_, i) => mc(i + 1)) },
  ];
  for (const q of bad) assert.throws(() => normalizeQuiz(q), { code: 'INVALID_MANUAL_QUIZ', status: 400 });
});

test('a stale quiz save is a conflict and a current one bumps the revision', () => {
  const next = applyVersionedSave(quiz, 2, normalizeQuiz({ id: quiz.id, title: 'Bio 2', questions: [mc(1)] }), NOW);
  assert.equal(next.version, 3);
  assert.throws(() => applyVersionedSave(next, 2, {}, NOW), { code: 'SOURCE_VERSION_CONFLICT', status: 409 });
});

const good = { answers: { [id(1)]: 'a', [id(2)]: 'false', [id(3)]: 'my words' }, selfGrades: { [id(3)]: true }, idempotencyKey: id(300) };
const build = (over = {}, extra = {}) => buildQuizAttempt({ quiz, input: { ...good, ...over }, existing: undefined, newId, now: NOW, ...extra });

test('the score is computed from the saved quiz, not trusted from the caller, and records the attempted version', () => {
  const { attempt, created } = build();
  assert.equal(created, true);
  assert.deepEqual(attempt.result, { correct: 2, total: 3, autoScored: 2, selfScored: 1 }); // a correct, false wrong, self-graded yes
  assert.equal(attempt.quizVersion, 2);
  assert.equal(attempt.quizId, quiz.id);
  assert.equal(attempt.completedAt, NOW);
  assert.deepEqual(Object.keys(attempt).sort(), ['answers', 'completedAt', 'id', 'idempotencyKey', 'quizId', 'quizVersion', 'result', 'selfGrades'].sort());
});

test('a retry with the same key and answers returns the original attempt; other data under that key conflicts', () => {
  const first = build().attempt;
  const retry = build({}, { existing: first, newId: () => id(901), now: '2030-01-01T00:00:00.000Z' });
  assert.equal(retry.created, false);
  assert.deepEqual(retry.attempt, first);
  assert.throws(() => build({ answers: { ...good.answers, [id(1)]: 'b' } }, { existing: first }), { code: 'IDEMPOTENCY_KEY_REUSED', status: 409 });
});

test('incomplete, unknown, and malformed attempts are rejected', () => {
  assert.throws(() => build({ idempotencyKey: 'x' }), { code: 'INVALID_IDEMPOTENCY_KEY' });
  assert.throws(() => build({ answers: { [id(1)]: 'a' } }), { code: 'QUIZ_ATTEMPT_INCOMPLETE', status: 400 });
  assert.throws(() => build({ selfGrades: {} }), { code: 'QUIZ_ATTEMPT_INCOMPLETE' });
  assert.throws(() => build({ answers: { ...good.answers, [id(77)]: 'x' } }), { code: 'INVALID_QUIZ_ATTEMPT' });
  assert.throws(() => build({ answers: { ...good.answers, [id(1)]: 5 } }), { code: 'INVALID_QUIZ_ATTEMPT' });
  assert.throws(() => build({ selfGrades: { [id(3)]: 'yes' } }), { code: 'INVALID_QUIZ_ATTEMPT' });
});

test('an attempt stays readable and unchanged after the quiz is edited', () => {
  const attempt = build().attempt;
  const edited = applyVersionedSave(quiz, 2, normalizeQuiz({ id: quiz.id, title: 'Bio v3', questions: [mc(1)] }), NOW);
  assert.equal(edited.version, 3);
  assert.equal(attempt.quizVersion, 2);
  assert.deepEqual(attempt.result, { correct: 2, total: 3, autoScored: 2, selfScored: 1 });
});
