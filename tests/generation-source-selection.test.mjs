import assert from 'node:assert/strict';
import test from 'node:test';
import { selectGenerationSources } from '../features/desk/generation/sourceSelection.ts';
import { artifactSources, sourceText, normalizeArtifactSource } from '../features/desk/generation/artifactSource.ts';
import { planStudyGeneration, parseStudyReply, studyPrompt } from '../features/desk/generation/model.ts';

const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const source=(n,text=`Source ${n} states that the cell membrane controls movement into and out of the cell. Cells are units of life.`)=>({workspaceId:id(n),noteId:id(n+100),version:n,title:`Note ${n}`,text,method:'ai'});
const choices=[source(1),source(2),source(3,'Unselected private source text must stay on this device.')];
const choose=(n,text)=>({workspaceId:id(n),text:text??choices[n-1].text});

test('explicit selections retain only chosen saved source revisions and exact excerpts',()=>{
  const picked=selectGenerationSources(choices,[choose(2),choose(1,'Cells are units of life.')]);
  assert.deepEqual(artifactSources(picked).map(s=>s.workspaceId),[id(2),id(1)]);
  assert.equal(artifactSources(picked)[1].text,'Cells are units of life.');
  assert.equal(picked.version,2);assert.equal(picked.additionalSources[0].version,1);
  assert.doesNotMatch(sourceText(picked),/Unselected private/);
  assert.equal(choices[0].text,source(1).text);
});

test('selection rejects missing, duplicate, invented and excessive excerpts without cutting',()=>{
  for(const selected of [[],[choose(1),choose(1)],[{workspaceId:id(9),text:'Invented'}],[choose(1,'Invented excerpt')],[choose(1,'tiny')]]) assert.throws(()=>selectGenerationSources(choices,selected));
  const long=source(1,'x'.repeat(12001));assert.throws(()=>selectGenerationSources([long],[{workspaceId:long.workspaceId,text:long.text}]));
  const many=Array.from({length:6},(_,i)=>source(i+1));
  assert.throws(()=>selectGenerationSources(many,many.map(s=>({workspaceId:s.workspaceId,text:s.text}))));
});

test('multi-source snapshots validate all members and refuse nesting, duplicates and oversized totals',()=>{
  const bundle=selectGenerationSources(choices,[choose(1),choose(2)]);
  assert.deepEqual(normalizeArtifactSource(bundle),bundle);
  for(const additionalSources of [[{...source(2),noteId:'bad'}],[source(1)],[{...source(2),additionalSources:[source(3)]}],Array(5).fill(source(2))]) assert.throws(()=>normalizeArtifactSource({...source(1),additionalSources}));
  assert.throws(()=>normalizeArtifactSource({...source(1,'x'.repeat(300000)),additionalSources:[source(2,'y'.repeat(300000))]}));
});

test('study plans separate the originating workspace and validate evidence against selected sources only',()=>{
  const selected=selectGenerationSources(choices,[choose(2)]);
  const plan=planStudyGeneration({kind:'summary',workspaceId:id(1),source:selected});
  assert.equal(plan.workspaceId,id(1));assert.equal(plan.source.workspaceId,id(2));
  const bundle=selectGenerationSources(choices,[choose(1),choose(2)]);
  const multi=planStudyGeneration({kind:'summary',workspaceId:id(1),source:bundle});
  assert.match(studyPrompt(multi),/Source 2 states/);assert.doesNotMatch(studyPrompt(multi),/Unselected private/);
  const reply={title:'Cells',markdown:'Cells are units of life.',evidence:['Source 2 states that the cell membrane controls movement into and out of the cell.']};
  assert.equal(parseStudyReply(reply,multi).markdown,reply.markdown);
  assert.throws(()=>parseStudyReply({...reply,evidence:[choices[2].text]},multi));
  assert.throws(()=>planStudyGeneration({kind:'summary',workspaceId:'bad',source:selected}));
});
