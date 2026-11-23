import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderComponent } from './helpers/render-component.mjs';

const quizModel = await import('../features/desk/quizzes/model.ts').catch(() => ({}));
const { validateManualQuiz, moveManualQuizQuestion, scoreManualQuiz } = quizModel;

const question = (overrides = {}) => ({
  id: 'q1',
  type: 'multiple-choice',
  prompt: 'Which organelle produces most cellular ATP?',
  options: ['Mitochondrion', 'Ribosome'],
  correctAnswer: 'Mitochondrion',
  explanation: 'ATP is mainly produced in mitochondria.',
  difficulty: 'moderate',
  ...overrides,
});

const quiz = (overrides = {}) => ({
  id: 'quiz-1',
  title: 'Cell biology',
  questions: [question()],
  ...overrides,
});

test('manual quiz validation rejects empty titles and incomplete questions', () => {
  assert.equal(typeof validateManualQuiz, 'function');
  assert.ok(validateManualQuiz(quiz({ title: '  ' })));
  assert.ok(validateManualQuiz(quiz({ questions: [] })));
  assert.ok(validateManualQuiz(quiz({ questions: [question({ prompt: ' ' })] })));
  assert.equal(validateManualQuiz(quiz()), null);
});

test('multiple-choice validation requires two options and a selected answer', () => {
  assert.equal(typeof validateManualQuiz, 'function');
  assert.ok(validateManualQuiz(quiz({ questions: [question({ options: ['Only one'] })] })));
  assert.ok(validateManualQuiz(quiz({ questions: [question({ correctAnswer: '' })] })));
  assert.ok(validateManualQuiz(quiz({ questions: [question({ correctAnswer: 'Not an option' })] })));
  assert.equal(validateManualQuiz(quiz({ questions: [question({ options: [' A ', 'B'], correctAnswer: ' A ' })] })), null);
});

test('question reorder preserves content and ignores invalid indexes', () => {
  assert.equal(typeof moveManualQuizQuestion, 'function');
  const questions = [question(), question({ id: 'q2', prompt: 'Second?' })];
  assert.deepEqual(moveManualQuizQuestion(questions, 0, 1), [questions[1], questions[0]]);
  assert.deepEqual(moveManualQuizQuestion(questions, -1, 1), questions);
  assert.deepEqual(moveManualQuizQuestion(questions, 0, 2), questions);
});

test('quiz scoring auto-scores objective answers but uses self-grades for short answers', () => {
  assert.equal(typeof scoreManualQuiz, 'function');
  const questions = [
    question(),
    question({ id: 'q2', type: 'true-false', prompt: 'Cells have membranes.', options: ['true', 'false'], correctAnswer: 'true' }),
    question({ id: 'q3', type: 'short-answer', prompt: 'Name the molecule cells use for energy.', options: [], correctAnswer: 'ATP' }),
    question({ id: 'q4', type: 'short-answer', prompt: 'Name a cell structure.', options: [], correctAnswer: 'Nucleus' }),
  ];
  assert.deepEqual(
    scoreManualQuiz(quiz({ questions }), { q1: 'Mitochondrion', q2: 'false', q3: 'not an exact match', q4: 'Nucleus' }, { q3: true, q4: false }),
    { correct: 2, total: 4, autoScored: 2, selfScored: 2 },
  );
});

test('an unfinished quiz attempt exposes an edit action', async () => {
  const markup = renderComponent(new URL('../features/desk/components/ManualQuizAttempt.tsx', import.meta.url), 'ManualQuizAttempt', {
    quiz: {
      id: 'quiz-1',
      title: 'Cell biology',
      questions: [{
        id: 'q1', type: 'true-false', prompt: 'Cells have membranes.', options: ['true', 'false'],
        correctAnswer: 'true', explanation: '', difficulty: 'moderate',
      }],
    },
    onEdit: () => {},
  });

  assert.match(markup, /<button\b[^>]*>[\s\S]*?Edit quiz[\s\S]*?<\/button>/);
});

test('the real quiz flow persists definitions and offers a safe reload after version conflicts', async () => {
  const [flow, editor, attempt] = await Promise.all([
    readFile(new URL('../features/desk/components/ManualQuizFlow.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../features/desk/components/ManualQuizEditor.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../features/desk/components/ManualQuizAttempt.tsx', import.meta.url), 'utf8'),
  ]);

  assert.match(flow, /storage = hostedQuizStorage/);
  assert.match(flow, /storage\.createQuiz\(/);
  assert.match(flow, /storage\.saveQuiz\(/);
  assert.match(flow, /storage\.getQuiz\(/);
  assert.match(flow, /MANUAL_QUIZ_VERSION_CONFLICT|error\.status === 409/);
  assert.match(editor, /Saved to your account/);
  assert.match(editor, /Discard my edits and reload the saved quiz/);
  assert.doesNotMatch(editor, /Save preview|Preview only/);
  assert.match(attempt, /This result is temporary and was not saved to your account/);
  assert.doesNotMatch(flow, /generateAssessment|process-material/);
});
