import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createNoteOnce,
  loadWorkspaceForDesk,
  resolveWorkspaceTab,
} from '../features/desk/controllerFlows.ts';

const workspace = {
  id: 'workspace-1',
  title: 'Biology notes',
  updatedAt: '2026-10-21T00:00:00Z',
  lastOpenedTab: 'note',
  sourceType: 'note',
  note: {
    id: 'source-1',
    workspaceId: 'workspace-1',
    title: 'Biology notes',
    markdown: '# Biology',
    version: 1,
    updatedAt: '2026-10-21T00:00:00Z',
  },
};

test('a Library tab request selects a valid Desk tab and ignores invalid values', () => {
  assert.equal(resolveWorkspaceTab('flashcards', 'note'), 'flashcards');
  assert.equal(resolveWorkspaceTab('quiz', 'note'), 'quiz');
  assert.equal(resolveWorkspaceTab('unknown', 'note'), 'note');
  assert.equal(resolveWorkspaceTab(null, 'flashcards'), 'flashcards');
});

test('note creation starts only when invoked and rapid duplicate requests share one creation', async () => {
  const lock = { current: false };
  const routes = [];
  let createCalls = 0;
  let finishCreation;
  const createNote = async () => {
    createCalls++;
    await new Promise((resolve) => {
      finishCreation = resolve;
    });
    return workspace;
  };

  assert.equal(createCalls, 0, 'Rendering the Desk must not create content');

  const first = createNoteOnce(lock, createNote, (route) => routes.push(route));
  const duplicate = createNoteOnce(lock, createNote, (route) => routes.push(route));

  assert.equal(createCalls, 1);
  assert.equal(await duplicate, false);

  finishCreation();
  assert.equal(await first, true);
  assert.deepEqual(routes, ['/desk/workspace-1']);
});

test('creation lock is released after a failed request so the learner can retry', async () => {
  const lock = { current: false };
  let attempts = 0;
  const createNote = async () => {
    attempts++;
    if (attempts === 1) throw new Error('Network unavailable');
    return workspace;
  };

  await assert.rejects(
    createNoteOnce(lock, createNote, () => {}),
    /Network unavailable/,
  );
  const retried = await createNoteOnce(lock, createNote, () => {});

  assert.equal(retried, true);
  assert.equal(attempts, 2);
});

test('workspace loading returns owned data without changing it', async () => {
  const result = await loadWorkspaceForDesk('workspace-1', async (id) => {
    assert.equal(id, 'workspace-1');
    return workspace;
  });

  assert.deepEqual(result, { status: 'ready', workspace });
});

test('workspace loading defers note quizzes but restores a standalone quiz workspace', async () => {
  const savedQuiz = { id: 'quiz-id', workspaceId: workspace.id, title: 'Saved quiz', questions: [], version: 2, updatedAt: workspace.updatedAt };
  let noteQuizLoad = false;
  const noteResult = await loadWorkspaceForDesk('workspace-1', async () => workspace, undefined, undefined, async (id) => {
    noteQuizLoad = true;
    assert.equal(id, workspace.id);
    return savedQuiz;
  });
  assert.equal(noteQuizLoad, false);
  assert.equal(noteResult.workspace.title, workspace.title);

  const quizOnlyWorkspace = { ...workspace, sourceType: null, note: null, lastOpenedTab: 'quiz' };
  const quizOnlyResult = await loadWorkspaceForDesk('workspace-1', async () => quizOnlyWorkspace, undefined, undefined, async () => savedQuiz);
  assert.equal(quizOnlyResult.workspace.quiz, savedQuiz);
  assert.equal(quizOnlyResult.workspace.title, savedQuiz.title);
});

test('workspace loading maps a 404 to a non-disclosing not-found state', async () => {
  const result = await loadWorkspaceForDesk('missing', async () => {
    throw Object.assign(new Error('Not found'), { status: 404 });
  });

  assert.deepEqual(result, { status: 'not-found' });
});

test('workspace loading returns a retryable message for other failures', async () => {
  const result = await loadWorkspaceForDesk('workspace-1', async () => {
    throw new Error('Network unavailable');
  });

  assert.deepEqual(result, {
    status: 'error',
    message: 'Network unavailable',
  });
});
