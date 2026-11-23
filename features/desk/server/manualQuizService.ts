import { validateManualQuiz, type ManualQuiz, type ManualQuizQuestion, type SavedManualQuiz } from '#quiz-model';
import type { WorkspaceSummary } from '../types';
import type { WorkspaceDbClient } from './workspaceService';

export const MAX_MANUAL_QUIZ_QUESTIONS = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ManualQuizRecord = SavedManualQuiz;

export class ManualQuizServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'ManualQuizServiceError';
    this.code = code;
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireId(id: string, field: string) {
  if (!UUID.test(id)) throw new ManualQuizServiceError(`INVALID_${field.toUpperCase()}`, `Invalid ${field}`);
}

function validateQuiz(quiz: ManualQuiz) {
  if (!quiz || typeof quiz.title !== 'string' || !Array.isArray(quiz.questions)) {
    throw new ManualQuizServiceError('INVALID_MANUAL_QUIZ', 'The quiz data is invalid.');
  }
  if (quiz.questions.length > MAX_MANUAL_QUIZ_QUESTIONS) {
    throw new ManualQuizServiceError('INVALID_MANUAL_QUIZ', `A quiz can contain up to ${MAX_MANUAL_QUIZ_QUESTIONS} questions.`);
  }
  if (quiz.questions.some((question) => !isRecord(question) || typeof question.id !== 'string' || !UUID.test(question.id)) ||
      new Set(quiz.questions.map((question) => question.id.toLowerCase())).size !== quiz.questions.length) {
    throw new ManualQuizServiceError('INVALID_MANUAL_QUIZ', 'Each question needs a unique valid ID.');
  }
  const message = validateManualQuiz(quiz);
  if (message) throw new ManualQuizServiceError('INVALID_MANUAL_QUIZ', message);
  if (quiz.questions.some((question) => question.prompt.length > 4000 || question.correctAnswer.length > 4000 ||
      question.explanation.length > 4000 || question.options.length > 50 || question.options.some((option) => option.length > 4000))) {
    throw new ManualQuizServiceError('INVALID_MANUAL_QUIZ', 'A quiz question or answer exceeds the allowed size.');
  }
  if (quiz.questions.some((question) =>
    (question.type === 'multiple-choice' && new Set(question.options.map((option) => option.trim())).size !== question.options.length) ||
    (question.type === 'true-false' && (question.options.length !== 2 || question.options[0] !== 'true' || question.options[1] !== 'false')) ||
    (question.type === 'short-answer' && question.options.length !== 0))) {
    throw new ManualQuizServiceError('INVALID_MANUAL_QUIZ', 'The quiz choices do not match the selected question types.');
  }
  return { ...quiz, title: quiz.title.trim() };
}

function databaseError(error: unknown): ManualQuizServiceError {
  const raw = isRecord(error) ? error : {};
  const message = typeof raw.message === 'string' ? raw.message : '';
  const code = typeof raw.code === 'string' ? raw.code : '';
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(code) && /manual_quiz/i.test(message)) {
    return new ManualQuizServiceError('MANUAL_QUIZ_STORAGE_UNAVAILABLE', 'Quiz saving is not enabled on this database yet. Apply the manual quiz migration in Supabase, then retry.', 503);
  }
  if (message.includes('MANUAL_QUIZ_VERSION_CONFLICT')) return new ManualQuizServiceError('MANUAL_QUIZ_VERSION_CONFLICT', 'This quiz changed elsewhere. Reload it before saving.', 409);
  if (message.includes('MANUAL_QUIZ_ALREADY_EXISTS')) return new ManualQuizServiceError('MANUAL_QUIZ_ALREADY_EXISTS', 'This workspace already has a practice quiz.', 409);
  if (message.includes('MANUAL_QUIZ_NOT_FOUND') || message.includes('MANUAL_QUIZ_WORKSPACE_NOT_FOUND') || code === 'P0002') return new ManualQuizServiceError('MANUAL_QUIZ_NOT_FOUND', 'Practice quiz not found.', 404);
  if (message.includes('MANUAL_QUIZ_QUESTION_ID_CONFLICT') || message.includes('INVALID_MANUAL_QUIZ') || code === '22023') return new ManualQuizServiceError('INVALID_MANUAL_QUIZ', 'The quiz data is invalid.');
  return new ManualQuizServiceError('DATABASE_ERROR', 'Unable to save practice quiz data.', 500);
}

function questionsFromRows(value: unknown): ManualQuizQuestion[] {
  if (!Array.isArray(value)) throw databaseError(null);
  return value.map((row) => {
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.question_type !== 'string' ||
        typeof row.prompt !== 'string' || !Array.isArray(row.options) || !row.options.every((option: unknown) => typeof option === 'string') ||
        typeof row.correct_answer !== 'string' || typeof row.explanation !== 'string' || typeof row.difficulty !== 'string') throw databaseError(null);
    return {
      id: row.id,
      type: row.question_type as ManualQuizQuestion['type'],
      prompt: row.prompt,
      options: row.options as string[],
      correctAnswer: row.correct_answer,
      explanation: row.explanation,
      difficulty: row.difficulty as ManualQuizQuestion['difficulty'],
    };
  });
}

function quizFromRows(value: unknown, questions: unknown): ManualQuizRecord {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.workspace_id !== 'string' ||
      typeof value.title !== 'string' || typeof value.updated_at !== 'string') throw databaseError(null);
  const version = Number(value.version);
  if (!Number.isSafeInteger(version) || version < 1) throw databaseError(null);
  return {
    id: value.id,
    workspaceId: value.workspace_id,
    title: value.title,
    version,
    questions: questionsFromRows(questions),
    updatedAt: value.updated_at,
  };
}

function questionPayload(questions: ManualQuizQuestion[]) {
  return questions.map(({ id, type, prompt, options, correctAnswer, explanation, difficulty }) => ({
    id, question_type: type, prompt: prompt.trim(), options: options.map((option) => option.trim()),
    correct_answer: correctAnswer.trim(), explanation: explanation.trim(), difficulty,
  }));
}

export async function createManualQuiz(
  db: WorkspaceDbClient,
  userId: string,
  input: Pick<ManualQuiz, 'title' | 'questions'> & { quizId: string; workspaceId?: string | null },
): Promise<{ workspace: WorkspaceSummary; quiz: ManualQuizRecord }> {
  requireId(userId, 'user_id');
  requireId(input.quizId, 'quiz_id');
  if (input.workspaceId) requireId(input.workspaceId, 'workspace_id');
  const normalized = validateQuiz({ id: input.quizId, title: input.title, questions: input.questions });
  const { data, error } = await db.rpc('create_manual_quiz', {
    p_quiz_id: input.quizId,
    p_workspace_id: input.workspaceId ?? null,
    p_title: normalized.title,
    p_questions: questionPayload(normalized.questions),
  });
  if (error) throw databaseError(error);
  const payload: unknown = data;
  if (!isRecord(payload) || !isRecord(payload.workspace)) throw databaseError(null);
  const quiz = quizFromRows(payload.quiz, payload.questions);
  const workspace = payload.workspace;
  if (typeof workspace.id !== 'string' || typeof workspace.updated_at !== 'string') throw databaseError(null);
  return {
    workspace: { id: workspace.id, title: typeof workspace.title === 'string' ? workspace.title : quiz.title, updatedAt: workspace.updated_at, lastOpenedTab: 'quiz', sourceType: null },
    quiz,
  };
}

export async function getManualQuizForWorkspace(db: WorkspaceDbClient, userId: string, workspaceId: string): Promise<ManualQuizRecord | null> {
  requireId(userId, 'user_id');
  requireId(workspaceId, 'workspace_id');
  const { data: quiz, error } = await db.from('manual_quizzes').select('id, workspace_id, title, version, updated_at')
    .eq('user_id', userId).eq('workspace_id', workspaceId).maybeSingle();
  if (error) throw databaseError(error);
  if (!quiz) return null;
  const { data: questions, error: questionError } = await db.from('manual_quiz_questions')
    .select('id, question_type, prompt, options, correct_answer, explanation, difficulty, position')
    .eq('user_id', userId).eq('quiz_id', quiz.id).order('position', { ascending: true });
  if (questionError) throw databaseError(questionError);
  return quizFromRows(quiz, questions);
}

export async function getManualQuiz(db: WorkspaceDbClient, userId: string, quizId: string): Promise<ManualQuizRecord | null> {
  requireId(userId, 'user_id');
  requireId(quizId, 'quiz_id');
  const { data: quiz, error } = await db.from('manual_quizzes').select('id, workspace_id, title, version, updated_at')
    .eq('user_id', userId).eq('id', quizId).maybeSingle();
  if (error) throw databaseError(error);
  if (!quiz) return null;
  const { data: questions, error: questionError } = await db.from('manual_quiz_questions')
    .select('id, question_type, prompt, options, correct_answer, explanation, difficulty, position')
    .eq('user_id', userId).eq('quiz_id', quizId).order('position', { ascending: true });
  if (questionError) throw databaseError(questionError);
  return quizFromRows(quiz, questions);
}

export async function saveManualQuiz(
  db: WorkspaceDbClient,
  userId: string,
  quizId: string,
  input: Pick<ManualQuiz, 'title' | 'questions'> & { expectedVersion: number },
): Promise<ManualQuizRecord> {
  requireId(userId, 'user_id');
  requireId(quizId, 'quiz_id');
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) throw new ManualQuizServiceError('INVALID_VERSION', 'Expected version must be a positive integer.');
  const normalized = validateQuiz({ id: quizId, title: input.title, questions: input.questions });
  const { data, error } = await db.rpc('save_manual_quiz', {
    p_quiz_id: quizId,
    p_expected_version: input.expectedVersion,
    p_title: normalized.title,
    p_questions: questionPayload(normalized.questions),
  });
  if (error) throw databaseError(error);
  const payload: unknown = data;
  if (!isRecord(payload)) throw databaseError(null);
  return quizFromRows(payload.quiz, payload.questions);
}

export async function deleteManualQuiz(db: WorkspaceDbClient, userId: string, quizId: string): Promise<boolean> {
  requireId(userId, 'user_id');
  requireId(quizId, 'quiz_id');
  const { data, error } = await db.rpc('delete_manual_quiz', { p_quiz_id: quizId });
  if (error) throw databaseError(error);
  const payload: unknown = data;
  if (!isRecord(payload) || typeof payload.workspaceDeleted !== 'boolean') throw databaseError(null);
  return payload.workspaceDeleted;
}
