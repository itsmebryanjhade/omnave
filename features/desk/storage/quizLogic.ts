import { scoreManualQuiz, validateManualQuiz, type ManualQuiz, type SavedManualQuiz } from '#quiz-model';
import { isValidNoteId, LocalNoteError } from '#note-model';
import { normalizeSourceRefs } from '#source-revisions';
import { normalizeArtifactSource } from '#artifact-source';
import type { QuizAttemptRecord } from '../types';

// Pure rules for local quizzes and attempts. They mirror the hosted service so both storages accept the same quizzes.

export const MAX_LOCAL_QUIZ_QUESTIONS = 500;

const reject = (code: string, message: string, status = 400) => new LocalNoteError(code, message, status);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function normalizeQuiz(input: unknown): ManualQuiz {
  const quiz = input as ManualQuiz;
  if (!isRecord(input) || typeof quiz.title !== 'string' || !Array.isArray(quiz.questions)) throw reject('INVALID_MANUAL_QUIZ', 'The quiz data is invalid.');
  if (quiz.questions.length > MAX_LOCAL_QUIZ_QUESTIONS) throw reject('INVALID_MANUAL_QUIZ', `A quiz can contain up to ${MAX_LOCAL_QUIZ_QUESTIONS} questions.`);
  if (quiz.questions.some((q) => !isRecord(q) || !isValidNoteId(q.id)) || new Set(quiz.questions.map((q) => q.id.toLowerCase())).size !== quiz.questions.length) {
    throw reject('INVALID_MANUAL_QUIZ', 'Each question needs a unique valid ID.');
  }
  const message = validateManualQuiz(quiz);
  if (message) throw reject('INVALID_MANUAL_QUIZ', message);
  if (quiz.questions.some((q) => q.prompt.length > 4000 || q.correctAnswer.length > 4000 || q.explanation.length > 4000 || q.options.length > 50 || q.options.some((o) => o.length > 4000))) {
    throw reject('INVALID_MANUAL_QUIZ', 'A quiz question or answer exceeds the allowed size.');
  }
  if (quiz.questions.some((q) =>
    (q.type === 'multiple-choice' && new Set(q.options.map((o) => o.trim())).size !== q.options.length) ||
    (q.type === 'true-false' && (q.options.length !== 2 || q.options[0] !== 'true' || q.options[1] !== 'false')) ||
    (q.type === 'short-answer' && q.options.length !== 0))) {
    throw reject('INVALID_MANUAL_QUIZ', 'The quiz choices do not match the selected question types.');
  }
  return {
    id: quiz.id,
    title: quiz.title.trim(),
    questions: quiz.questions.map(({ id, type, prompt, options, correctAnswer, explanation, difficulty, sourceRefs, source }) => (
      { id, type, prompt, options: [...options], correctAnswer, explanation, difficulty, ...(sourceRefs!==undefined?{sourceRefs:normalizeSourceRefs(sourceRefs)}:{}), ...(source?{source:normalizeArtifactSource(source)}:{}) }
    )),
  };
}

interface AttemptInput { answers: unknown; selfGrades: unknown; idempotencyKey: unknown }

const canonical = (record: Record<string, unknown>) => JSON.stringify(Object.keys(record).sort().map((key) => [key, record[key]]));

export function buildQuizAttempt(args: {
  quiz: SavedManualQuiz;
  input: AttemptInput;
  existing: QuizAttemptRecord | undefined;
  newId: () => string;
  now: string;
}): { attempt: QuizAttemptRecord; created: boolean } {
  const { quiz, input, existing, newId, now } = args;
  if (!isValidNoteId(input.idempotencyKey)) throw reject('INVALID_IDEMPOTENCY_KEY', 'A valid retry key is required.');
  if (!isRecord(input.answers) || !isRecord(input.selfGrades)) throw reject('INVALID_QUIZ_ATTEMPT', 'The quiz attempt is not valid.');
  const byId = new Map(quiz.questions.map((question) => [question.id, question]));
  const answers: Record<string, string> = {};
  for (const [questionId, value] of Object.entries(input.answers)) {
    if (!byId.has(questionId) || typeof value !== 'string') throw reject('INVALID_QUIZ_ATTEMPT', 'The quiz attempt is not valid.');
    answers[questionId] = value;
  }
  const selfGrades: Record<string, boolean> = {};
  for (const [questionId, value] of Object.entries(input.selfGrades)) {
    if (byId.get(questionId)?.type !== 'short-answer' || typeof value !== 'boolean') throw reject('INVALID_QUIZ_ATTEMPT', 'The quiz attempt is not valid.');
    selfGrades[questionId] = value;
  }
  if (existing) {
    if (existing.quizId === quiz.id && canonical(existing.answers) === canonical(answers) && canonical(existing.selfGrades) === canonical(selfGrades)) {
      return { attempt: existing, created: false };
    }
    throw reject('IDEMPOTENCY_KEY_REUSED', 'This quiz attempt conflicts with an earlier request.', 409);
  }
  const complete = quiz.questions.every((question) => answers[question.id]?.trim() && (question.type !== 'short-answer' || Object.hasOwn(selfGrades, question.id)));
  if (!complete) throw reject('QUIZ_ATTEMPT_INCOMPLETE', 'Answer every question before finishing the quiz.');
  return {
    created: true,
    attempt: {
      id: newId(), quizId: quiz.id, quizVersion: quiz.version, answers, selfGrades,
      result: scoreManualQuiz(quiz, answers, selfGrades), completedAt: now, idempotencyKey: input.idempotencyKey as string,
    },
  };
}
