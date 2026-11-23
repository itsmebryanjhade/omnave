import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAssessmentBatch, validateOverview } from '../lib/ai-validation.ts';

const quiz = (extra = {}) => ({
  question: 'Which boundary type creates new crust at a mid-ocean ridge?',
  options: ['Divergent', 'Convergent', 'Transform', 'Subduction'],
  correctAnswer: 'Divergent',
  explanation: 'At divergent boundaries plates move apart and magma rises to form new crust, as the source describes for the Mid-Atlantic Ridge.',
  difficulty: 'easy', topic: 'Plate boundaries', cognitiveLevel: 'recall', ...extra,
});
const batch = (extra = {}) => ({ flashcards: [{ front: 'What is the lithosphere?', back: 'The crust and uppermost mantle.' }], quizzes: [quiz(extra)] });
const rejects = (value, code) => assert.throws(() => validateAssessmentBatch(value), (error) => new RegExp(code).test(error.message), code);

test('a normal batch passes and reports its counts', () => {
  const result = validateAssessmentBatch(batch());
  assert.deepEqual(result.quality, { valid: true, flashcardCount: 1, quizCount: 1 });
});

test('an explanation that names the wrong options is a good explanation, not a placeholder', () => {
  const explanations = [
    'Option B is incorrect because convergent boundaries destroy crust; Option A is correct because divergent boundaries create it.',
    'The source says new crust forms where plates separate, so the answer is Divergent. Option C describes sliding plates, which does not make crust.',
    'A tempting choice is option D, but subduction recycles crust rather than creating it.',
  ];
  for (const explanation of explanations) assert.doesNotThrow(() => validateAssessmentBatch(batch({ explanation })), explanation);
});

test('a question or flashcard that mentions an option letter is fine', () => {
  assert.doesNotThrow(() => validateAssessmentBatch(batch({ question: 'Why is option A, divergent, the only boundary that creates new crust?' })));
  assert.doesNotThrow(() => validateAssessmentBatch({ flashcards: [{ front: 'Which option a student picks for new crust?', back: 'Divergent boundaries.' }], quizzes: [quiz()] }));
});

test('real placeholders are still refused wherever they appear', () => {
  rejects(batch({ explanation: 'placeholder explanation text here' }), 'QUALITY_INVALID_QUIZ_EXPLANATION_0');
  rejects(batch({ explanation: 'Description not generated for this question.' }), 'QUALITY_INVALID_QUIZ_EXPLANATION_0');
  rejects(batch({ explanation: 'Correct answer explanation goes here.' }), 'QUALITY_INVALID_QUIZ_EXPLANATION_0');
  rejects(batch({ topic: 'placeholder' }), 'QUALITY_INVALID_QUIZ_TOPIC_0');
  rejects({ flashcards: [{ front: 'placeholder front', back: 'A real back.' }], quizzes: [quiz()] }, 'QUALITY_INVALID_FLASHCARD_FRONT_0');
});

test('an answer choice that is only a label ("Option A") is refused, but a real choice that starts with the word is not', () => {
  rejects(batch({ options: ['Option A', 'Convergent', 'Transform', 'Subduction'], correctAnswer: 'Convergent' }), 'QUALITY_INVALID_QUIZ_0_OPTION_0');
  rejects(batch({ options: ['Divergent', 'option b.', 'Transform', 'Subduction'] }), 'QUALITY_INVALID_QUIZ_0_OPTION_1');
  assert.doesNotThrow(() => validateAssessmentBatch(batch({ options: ['Divergent', 'Option pricing at a boundary', 'Transform', 'Subduction'] })));
});

test('the other quality rules are unchanged', () => {
  rejects(batch({ explanation: 'Too bad' }), 'QUALITY_INVALID_QUIZ_EXPLANATION_0');
  rejects(batch({ difficulty: 'impossible' }), 'QUALITY_INVALID_DIFFICULTY_0');
  rejects(batch({ cognitiveLevel: 'vibes' }), 'QUALITY_INVALID_COGNITIVE_LEVEL_0');
  rejects(batch({ correctAnswer: 'Not listed' }), 'QUALITY_ANSWER_NOT_IN_OPTIONS_0');
  rejects(batch({ options: ['Divergent', 'Divergent', 'Transform', 'Subduction'] }), 'QUALITY_DUPLICATE_OPTIONS_0');
  rejects(batch({ options: ['Divergent', 'Convergent', 'Transform'] }), 'QUALITY_INVALID_OPTIONS_0');
  rejects({ flashcards: [], quizzes: [] }, 'QUALITY_EMPTY_ASSESSMENTS');
  rejects({ flashcards: [{ front: 'Same', back: 'One' }, { front: 'same', back: 'Two' }], quizzes: [quiz()] }, 'QUALITY_DUPLICATE_FLASHCARD_1');
  rejects(null, 'SCHEMA_INVALID_ASSESSMENTS');
});

test('the overview rules are unchanged: a real title and summary pass, placeholders and short text do not', () => {
  const summary = '# Plate tectonics\nEarth\'s outer shell is divided into plates that move over the mantle, which explains earthquakes and volcanoes.';
  assert.deepEqual(validateOverview({ title: 'Plates and the mantle', summary }).quality, { valid: true, summaryCharacters: summary.length });
  assert.throws(() => validateOverview({ title: 'Hi', summary }), /QUALITY_INVALID_TITLE/);
  assert.throws(() => validateOverview({ title: 'A real title', summary: 'too short' }), /QUALITY_INVALID_SUMMARY/);
  assert.throws(() => validateOverview({ title: 'A real title', summary: `placeholder ${summary}` }), /QUALITY_INVALID_SUMMARY/);
});
