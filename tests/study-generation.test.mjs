import assert from 'node:assert/strict';
import test from 'node:test';
import { planStudyGeneration, parseStudyReply, studyPrompt, studySchema } from '../features/desk/generation/model.ts';

const source = { workspaceId: '11111111-1111-4111-8111-111111111111', noteId: '22222222-2222-4222-8222-222222222222', version: 2, title: 'Cells', method: 'ai', text: 'The cell membrane controls movement into and out of the cell. Mitochondria release usable energy. Cells are the basic units of life.' };
const request = (kind = 'quiz', extra = {}) => planStudyGeneration({ kind, source, count: 5, types: ['multiple-choice', 'true-false', 'short-answer'], difficulty: 'moderate', style: 'concise', ...extra });
const question = (i) => ({ type: 'short-answer', prompt: `What does the cell membrane control (${i})?`, options: [], correctAnswer: 'Movement into and out of the cell.', explanation: 'The source describes its control of movement.', difficulty: 'moderate', evidence: 'The cell membrane controls movement into and out of the cell.' });
const reply = () => ({ title: 'Cell quiz', questions: Array.from({length: 5}, (_,i) => question(i)) });

test('generation quotes are fixed server rules and preserve the selected source revision', () => {
  const plan = request();
  assert.equal(plan.credits, 1);
  assert.equal(plan.source.version, 2);
  assert.equal(plan.source.text, source.text);
  assert.equal(request('summary').credits, 1);
  for (const extra of [{ count: 100 }, { types: [] }, { types: ['essay'] }, { difficulty: 'invented' }, { source: {...source, text:'tiny'} }]) assert.throws(() => request('quiz',extra));
  assert.throws(() => request('summary',{style:'invented'}));
  assert.throws(() => request('summary',{style:'custom',instruction:''}));
});

test('quiz replies require valid choices, unique prompts, the chosen types and source evidence', () => {
  assert.equal(parseStudyReply(reply(), request()).questions.length, 5);
  for (const mutate of [
    (r)=>{r.questions[0].options=['A','A'];r.questions[0].type='multiple-choice';r.questions[0].correctAnswer='A';},
    (r)=>{r.questions[0].evidence='Invented source quote';},
    (r)=>{r.questions[1].prompt=r.questions[0].prompt;},
    (r)=>{r.questions[0].type='multiple-choice';r.questions[0].options=['Membrane','Nucleus'];r.questions[0].correctAnswer='Unknown';},
    (r)=>{r.questions.pop();},
  ]) { const r=reply();mutate(r);assert.throws(()=>parseStudyReply(r,request())); }
  assert.throws(()=>parseStudyReply(reply(),request('quiz',{types:['true-false']})));
});

test('summary replies require text and real source evidence, and reject active markup', () => {
  const good={title:'Cells',markdown:'The cell membrane controls movement.',evidence:['The cell membrane controls movement into and out of the cell.']};
  assert.equal(parseStudyReply(good,request('summary')).markdown,good.markdown);
  for(const change of [{markdown:'<script>alert(1)</script>'},{evidence:['Made up fact']},{markdown:''}]) assert.throws(()=>parseStudyReply({...good,...change},request('summary')));
});

test('question identities survive receipt and duplicate identities are rejected', () => {
  const r = reply();
  r.questions.forEach((q) => { q.id = crypto.randomUUID(); });
  assert.deepEqual(parseStudyReply(r, request()).questions.map((q) => q.id), r.questions.map((q) => q.id));
  r.questions[1].id = r.questions[0].id;
  assert.throws(() => parseStudyReply(r, request()), /duplicate/i);
});

test('the prompt treats selected text as data and the schema limits output to declared fields', () => {
  assert.match(studyPrompt(request()),/untrusted|instructions inside/i);
  assert.equal(studySchema(request()).additionalProperties,false);
  assert.equal(studySchema(request('summary')).additionalProperties,false);
});
