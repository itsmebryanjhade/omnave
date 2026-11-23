import assert from 'node:assert/strict';
import test from 'node:test';
import { buildAcceptedStudy } from '../features/desk/generation/storage.ts';
import { normalizeReviewedReply, planStudyGeneration } from '../features/desk/generation/model.ts';
import { storesToCreate } from '../features/desk/storage/studyModel.ts';
const ID='11111111-1111-4111-8111-111111111111';
const NEXT='22222222-2222-4222-8222-222222222222';
const now='2026-11-16T12:00:00.000Z';
const source={workspaceId:ID,noteId:NEXT,version:3,title:'Cells',text:'Cells are the basic units of life. The cell membrane controls what enters and leaves each cell.',method:'ai'};
const draft={id:NEXT,plan:planStudyGeneration({kind:'summary',source}),reply:{title:'Cell summary',markdown:'Cells are units of life.',evidence:[]},createdAt:now,updatedAt:now,version:1};
test('accepting a summary makes a new study copy and keeps the original source snapshot',()=>{
 const out=buildAcceptedStudy(draft,()=>crypto.randomUUID(),now);
 assert.equal(out.workspace.id,draft.id);assert.notEqual(out.workspace.id,source.workspaceId);
 assert.equal(out.workspace.note.markdown,source.text);assert.equal(out.summary.markdown,draft.reply.markdown);
 assert.equal(out.workspace.note.title,draft.reply.title);
 assert.equal(out.summary.source.version,3);assert.equal(out.summary.source.workspaceId,source.workspaceId);
 assert.equal(out.summary.sourceNoteId,out.workspace.note.id);
});
test('reviewed quizzes can contain the learner\'s own count and types',()=>{
 const plan=planStudyGeneration({kind:'quiz',source,count:5,types:['true-false']});
 const edited=normalizeReviewedReply({title:'My quiz',questions:[{id:ID,type:'short-answer',prompt:'What is a cell?',options:[],correctAnswer:'A unit of life',explanation:'',difficulty:'easy'}]},plan);
 assert.equal(edited.questions.length,1);assert.equal(edited.questions[0].type,'short-answer');
 const accepted=buildAcceptedStudy({...draft,plan,reply:edited},()=>crypto.randomUUID(),now);
 assert.equal(accepted.quiz.source.text,source.text);assert.equal(accepted.workspace.note,null);
});
test('the upgrades add only draft stores and preserve all existing stores',()=>{
 assert.deepEqual(storesToCreate(3).map(s=>s.name),['studyDrafts','regenerationDrafts']);
 assert.deepEqual(storesToCreate(4).map(s=>s.name),['regenerationDrafts']);
 assert.deepEqual(storesToCreate(5),[]);
});
