import assert from 'node:assert/strict';
import test from 'node:test';
import { createManualQuiz, deleteManualQuiz, getManualQuizForWorkspace, saveManualQuiz } from '../features/desk/server/manualQuizService.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const WORKSPACE_ID = '22222222-2222-4222-8222-222222222222';
const QUIZ_ID = '33333333-3333-4333-8333-333333333333';
const QUESTION_ID = '44444444-4444-4444-8444-444444444444';
const input = {
  quizId: QUIZ_ID,
  workspaceId: WORKSPACE_ID,
  title: 'Cell review',
  questions: [{ id: QUESTION_ID, type: 'true-false', prompt: ' Cells use ATP. ', options: ['true', 'false'], correctAnswer: 'true', explanation: '', difficulty: 'easy' }],
};
const questionRow = { id: QUESTION_ID, question_type: 'true-false', prompt: 'Cells use ATP.', options: ['true', 'false'], correct_answer: 'true', explanation: '', difficulty: 'easy' };

test('createManualQuiz sends the authenticated, normalized quiz through the atomic RPC', async () => {
  let call;
  const db = { rpc: async (name, args) => { call = { name, args }; return { data: {
    workspace: { id: WORKSPACE_ID, title: input.title, updated_at: '2026-10-23T00:00:00Z', last_opened_tab: 'quiz' },
    quiz: { id: QUIZ_ID, workspace_id: WORKSPACE_ID, title: input.title, version: 1, updated_at: '2026-10-23T00:00:00Z' },
    questions: [{ ...questionRow, position: 0 }],
  }, error: null }; } };
  const result = await createManualQuiz(db, USER_ID, input);
  assert.equal(call.name, 'create_manual_quiz');
  assert.equal(call.args.p_quiz_id, QUIZ_ID);
  assert.equal(call.args.p_workspace_id, WORKSPACE_ID);
  assert.equal(call.args.p_questions[0].question_type, 'true-false');
  assert.equal(call.args.p_questions[0].prompt, 'Cells use ATP.');
  assert.equal(result.quiz.questions[0].correctAnswer, 'true');
  assert.equal(result.workspace.lastOpenedTab, 'quiz');
});

test('saveManualQuiz returns the new version and maps stale database writes to 409', async () => {
  const db = { rpc: async (_name, args) => ({ data: {
    quiz: { id: QUIZ_ID, workspace_id: WORKSPACE_ID, title: args.p_title, version: 2, updated_at: '2026-10-23T00:01:00Z' },
    questions: [{ ...questionRow, position: 0 }],
  }, error: null }) };
  const saved = await saveManualQuiz(db, USER_ID, QUIZ_ID, { expectedVersion: 1, title: input.title, questions: input.questions });
  assert.equal(saved.version, 2);
  assert.equal(saved.questions[0].id, QUESTION_ID);

  const conflictDb = { rpc: async () => ({ data: null, error: { code: 'P0001', message: 'MANUAL_QUIZ_VERSION_CONFLICT' } }) };
  await assert.rejects(saveManualQuiz(conflictDb, USER_ID, QUIZ_ID, { expectedVersion: 1, title: input.title, questions: input.questions }), (error) => error.code === 'MANUAL_QUIZ_VERSION_CONFLICT' && error.status === 409);
});

test('manual quiz service rejects invalid and oversized question collections before database access', async () => {
  let calls = 0;
  const db = { rpc: async () => { calls += 1; return { data: null, error: null }; } };
  await assert.rejects(createManualQuiz(db, USER_ID, { ...input, questions: [{ ...input.questions[0], id: 'bad' }] }), (error) => error.status === 400);
  await assert.rejects(createManualQuiz(db, USER_ID, { ...input, questions: Array(501).fill(input.questions[0]) }), (error) => error.status === 400);
  await assert.rejects(createManualQuiz(db, USER_ID, { ...input, questions: [{ ...input.questions[0], options: ['true', 'true'] }] }), (error) => error.status === 400);
  assert.equal(calls, 0);
});

test('workspace quiz loading scopes both queries by owner and preserves question order', async () => {
  const calls = [];
  const db = {
    from: (table) => {
      const query = {
        select: () => query,
        eq: (key, value) => { calls.push([table, key, value]); return query; },
        maybeSingle: async () => ({ data: { id: QUIZ_ID, workspace_id: WORKSPACE_ID, title: input.title, version: 1, updated_at: '2026-10-23T00:00:00Z' }, error: null }),
        order: async () => ({ data: [{ ...questionRow, position: 0 }], error: null }),
      };
      return query;
    },
  };
  const loaded = await getManualQuizForWorkspace(db, USER_ID, WORKSPACE_ID);
  assert.equal(loaded.questions[0].id, QUESTION_ID);
  assert.ok(calls.some(([table, key, value]) => table === 'manual_quizzes' && key === 'user_id' && value === USER_ID));
  assert.ok(calls.some(([table, key, value]) => table === 'manual_quiz_questions' && key === 'user_id' && value === USER_ID));
});

test('quiz deletion delegates only the quiz ID; user authority comes from the server session', async () => {
  let call;
  const db = { rpc: async (name, args) => { call = { name, args }; return { data: { workspaceDeleted: false }, error: null }; } };
  assert.equal(await deleteManualQuiz(db, USER_ID, QUIZ_ID), false);
  assert.deepEqual(call, { name: 'delete_manual_quiz', args: { p_quiz_id: QUIZ_ID } });
});

test('missing hosted quiz schema returns an actionable migration-required error', async () => {
  const db = { rpc: async () => ({ data: null, error: { code: 'PGRST202', message: 'Could not find function create_manual_quiz in schema cache' } }) };
  await assert.rejects(createManualQuiz(db, USER_ID, input), (error) => error.code === 'MANUAL_QUIZ_STORAGE_UNAVAILABLE' && error.status === 503 && /migration in Supabase/.test(error.message));
});
