import assert from 'node:assert/strict';
import test from 'node:test';
import { createManualQuizCollectionHandlers, createManualQuizDetailHandlers } from '../features/desk/server/manualQuizRouteHandlers.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const QUIZ_ID = '22222222-2222-4222-8222-222222222222';
const QUESTION_ID = '33333333-3333-4333-8333-333333333333';
const validQuiz = {
  quizId: QUIZ_ID,
  title: 'Cell review',
  questions: [{ id: QUESTION_ID, type: 'true-false', prompt: 'Cells use ATP.', options: ['true', 'false'], correctAnswer: 'true', explanation: '', difficulty: 'easy' }],
};

const context = (id) => ({ params: Promise.resolve({ id }) });
const auth = async () => ({ supabase: {}, user: { id: USER_ID } });

test('manual quiz collection requires authentication and a workspace for lookup', async () => {
  const handlers = createManualQuizCollectionHandlers({ authenticate: async () => { throw Object.assign(new Error('Sign in required'), { name: 'AuthenticationError' }); }, getQuiz: async () => null, createQuiz: async () => ({}) });
  assert.equal((await handlers.GET(new Request('http://localhost/api/manual-quizzes?workspaceId=x'))).status, 401);

  let calls = 0;
  const authenticated = createManualQuizCollectionHandlers({ authenticate: auth, getQuiz: async () => { calls += 1; return null; }, createQuiz: async () => ({}) });
  assert.equal((await authenticated.GET(new Request('http://localhost/api/manual-quizzes'))).status, 400);
  assert.equal(calls, 0);
});

test('manual quiz creation validates questions and returns persisted workspace and quiz', async () => {
  let captured;
  const handlers = createManualQuizCollectionHandlers({
    authenticate: auth,
    getQuiz: async () => null,
    createQuiz: async (_db, userId, input) => { captured = { userId, input }; return { workspace: { id: QUIZ_ID }, quiz: input }; },
  });
  const invalid = await handlers.POST(new Request('http://localhost/api/manual-quizzes', { method: 'POST', body: JSON.stringify({ ...validQuiz, questions: [] }) }));
  assert.equal(invalid.status, 400);
  assert.equal(captured, undefined);

  const response = await handlers.POST(new Request('http://localhost/api/manual-quizzes', { method: 'POST', body: JSON.stringify(validQuiz) }));
  assert.equal(response.status, 201);
  assert.equal(captured.userId, USER_ID);
  assert.equal(captured.input.title, 'Cell review');
  assert.equal((await response.json()).quiz.title, 'Cell review');
});

test('manual quiz detail returns not-found and maps stale edits to a conflict', async () => {
  const handlers = createManualQuizDetailHandlers({
    authenticate: auth,
    getQuiz: async () => null,
    saveQuiz: async () => { throw Object.assign(new Error('changed'), { name: 'ManualQuizServiceError', code: 'MANUAL_QUIZ_VERSION_CONFLICT', status: 409 }); },
    deleteQuiz: async () => false,
  });
  const missing = await handlers.GET(new Request(`http://localhost/api/manual-quizzes/${QUIZ_ID}`), context(QUIZ_ID));
  assert.equal(missing.status, 404);

  const conflict = await handlers.PATCH(new Request(`http://localhost/api/manual-quizzes/${QUIZ_ID}`, {
    method: 'PATCH', body: JSON.stringify({ title: validQuiz.title, questions: validQuiz.questions, expectedVersion: 1 }),
  }), context(QUIZ_ID));
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).error.code, 'MANUAL_QUIZ_VERSION_CONFLICT');
});

test('manual quiz deletion requires the authenticated owner service and reports workspace retention', async () => {
  let deletedId;
  const handlers = createManualQuizDetailHandlers({
    authenticate: auth,
    getQuiz: async () => null,
    saveQuiz: async () => null,
    deleteQuiz: async (_db, userId, id) => { assert.equal(userId, USER_ID); deletedId = id; return false; },
  });
  const response = await handlers.DELETE(new Request(`http://localhost/api/manual-quizzes/${QUIZ_ID}`, { method: 'DELETE' }), context(QUIZ_ID));
  assert.equal(response.status, 200);
  assert.equal(deletedId, QUIZ_ID);
  assert.deepEqual(await response.json(), { workspaceDeleted: false });
});
