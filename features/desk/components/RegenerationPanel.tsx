'use client';

import React,{useEffect,useRef,useState} from 'react';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { recordedArtifactSources, type ArtifactSource } from '../generation/artifactSource';
import { makeRegenerationPlan, type RegenerationTarget, type RegenerationDraft, type RegenerationPlan, type RegenerationReply } from '../generation/regeneration';
import { requestRegeneration } from '../generation/regenerationClient';
import { holdReceived, receivedFor, forgetReceived } from '../generation/recovery';
import { fetchAllowance } from '../drafts/cloudDraftClient';
import { GenerationSourcePicker, GenerationSourcePreview, useGenerationSources } from './GenerationSourcePicker';
import { SourceReference } from './SourceArtifacts';
import { ManualQuizEditor } from './ManualQuizEditor';
import type { ManualFlashcard } from '../flashcards/model';
import type { ManualQuizQuestion } from '../quizzes/model';
import type { RegenerationStorage } from '../storage/localRegeneration';

import { PILL_PRIMARY as primary, PILL_SECONDARY as button } from '@/components/ds/buttons';
import { Disclosure, Studio } from '@/components/ds/controls';
import { RefreshCw } from 'lucide-react';

// The tint of the material being improved: cards peach, quizzes rose, summaries green.
const TINT:Record<RegenerationTarget['kind'],string>={flashcards:'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]',quiz:'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]',summary:'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]'};
const NOUN:Record<RegenerationTarget['kind'],[string,string]>={flashcards:['card','cards'],quiz:['question','questions'],summary:['passage','passages']};
const field='min-h-11 w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-3 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ux-brand)]';
const text=(value:RegenerationPlan['items'][number]['value'])=>typeof value==='string'?value:'front' in value?`${value.front}\n${value.back}`:`${value.prompt}\n${value.options.join('\n')}\nAnswer: ${value.correctAnswer}\n${value.explanation}`;

function Review({initial,storage,onApplied,onBack}:{initial:RegenerationDraft;storage:RegenerationStorage;onApplied:()=>Promise<void>;onBack:()=>void}) {
  const [draft,setDraft]=useState(initial),[reply,setReply]=useState(initial.reply),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const lock=useRef(false);
  const edit=(next:RegenerationReply)=>{setReply(next);setDirty(true);setError(null);};
  const save=async()=>{
    if(lock.current)return;lock.current=true;setBusy(true);setError(null);
    try{const next=await storage.saveEdits(draft.id,reply,draft.version);setDraft(next);setReply(next.reply);setDirty(false);}catch(e){setError(e instanceof Error?e.message:'Could not save draft edits.');}finally{lock.current=false;setBusy(false);}
  };
  const apply=async()=>{
    if(lock.current||dirty)return;lock.current=true;setBusy(true);setError(null);
    try{await storage.apply(draft.id,draft.version);await onApplied();}catch(e){setError(e instanceof Error?e.message:'Could not apply replacements. Your draft is kept.');}finally{lock.current=false;setBusy(false);}
  };
  const back=()=>{if(!dirty||window.confirm('Leave unsaved draft edits? The earlier saved draft and original material are kept.'))onBack();};
  const before=new Map(draft.plan.items.map(item=>[item.id,item.value]));
  const [one,many]=NOUN[draft.plan.kind];
  const count=draft.plan.items.length;
  return <Studio
    label="Review selected replacements"
    icon={<RefreshCw className="h-5 w-5"/>} iconClass={TINT[draft.plan.kind]}
    title="Review replacements"
    subtitle={`Nothing changes until you apply. Only these ${count} selected ${count===1?one:many} will change.`}
    onClose={back} closeLabel="Back to replacement drafts" closeDisabled={busy}
    footer={draft.plan.kind==='quiz'?undefined:<>
      <p role="status" className="m-0 min-w-0 flex-1 text-sm text-[var(--ux-muted)]">{dirty?'Unsaved draft edits':busy?'Saving…':'Replacement draft saved on this device'}</p>
      <button type="button" className={button} disabled={busy||!dirty} onClick={()=>void save()}>Save draft edits</button>
      <button type="button" className={primary} disabled={busy||dirty} onClick={()=>void apply()}>Apply selected replacements</button>
    </>}
  >
    <SourceReference source={draft.plan.source}><div className="flex min-w-0 flex-col gap-4">
      <p className="m-0 text-sm text-[var(--ux-muted)]">The title, other content and study history stay as saved. AI can make mistakes: check each replacement against the sources.</p>
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
        {draft.plan.kind==='quiz'?<>
          <Disclosure label={`Before: the ${count} selected ${count===1?one:many}`}><div className="flex flex-col gap-2">{draft.plan.items.map((item,index)=><pre key={item.id} className="m-0 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-[var(--ux-canvas)] p-3 text-sm">{index+1}. {text(item.value)}</pre>)}</div></Disclosure>
          <ManualQuizEditor quiz={{id:draft.plan.targetId,title:'Selected question replacements',questions:reply.replacements.map(row=>row.value as ManualQuizQuestion)}} titleReadOnly isSaved={!dirty} savedLabel="Replacement draft saved" isSaving={busy} saveLabel="Save draft edits" startLabel="Apply selected replacements" hasConflict={false} validationMessage={error} onChange={quiz=>edit({replacements:quiz.questions.map(q=>{const row=reply.replacements.find(r=>r.targetId===q.id);if(!row)throw new Error('Replacement identities must stay unchanged.');return {...row,value:q};})})} onSave={()=>void save()} onReload={back} onStart={()=>void apply()} fixedQuestions/>
        </>:
          reply.replacements.map((row,index)=>{const old=before.get(row.targetId);return <div key={row.targetId} className="flex min-w-0 flex-col gap-2 rounded-3xl border border-[var(--ux-border)] p-4">
            <h3 className="m-0 text-sm font-semibold text-[var(--ux-muted)]">{draft.plan.kind==='summary'?'Selected passage':`${one[0].toUpperCase()+one.slice(1)} ${index+1}`}</h3>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-1"><p className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--ux-muted)]">Before</p><pre className="m-0 min-h-24 whitespace-pre-wrap break-words rounded-2xl bg-[var(--ux-canvas)] p-3 font-[inherit] text-sm text-[var(--ux-muted)] line-through decoration-[var(--ux-border)]">{old===undefined?'Not available':text(old)}</pre></div>
              <div className="flex min-w-0 flex-col gap-1"><p className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--ux-brand)]">Replacement</p>
                {draft.plan.kind==='summary'?<textarea aria-label="Replacement passage" className={`${field} min-h-40`} maxLength={20000} value={row.value as string} onChange={e=>edit({replacements:[{...row,value:e.target.value}]})}/>:
                  (['front','back'] as const).map(side=><textarea key={side} aria-label={`Replacement ${index+1} ${side}`} placeholder={side==='front'?'Question / front':'Answer / back'} maxLength={4000} className={`${field} min-h-20 ${side==='front'?'font-semibold':''}`} value={(row.value as ManualFlashcard)[side]} onChange={e=>edit({replacements:reply.replacements.map(r=>r.targetId===row.targetId?{...r,value:{...r.value as ManualFlashcard,[side]:e.target.value}}:r)})}/>)}
              </div>
            </div>
          </div>;})}
      </fieldset>
      {error&&<p role="alert" className="m-0 text-sm text-red-700">{error}</p>}
    </div></SourceReference>
  </Studio>;
}

function recordedSources(target:RegenerationTarget):ArtifactSource[] {
  const sources=new Map<string,ArtifactSource>();
  for(const source of recordedArtifactSources(target.data))if((sources.get(source.workspaceId)?.version??0)<source.version)sources.set(source.workspaceId,source);
  return [...sources.values()];
}

export function RegenerationPanel({target,onBack,onApplied}:{target:RegenerationTarget;onBack:()=>void;onApplied:()=>Promise<void>}) {
  const {notes}=useDeskStorage();
  const storage=notes.regeneration!;
  const [sources,setSources]=useState(()=>recordedSources(target));
  const selection=useGenerationSources(sources[0],target.data.workspaceId,notes.attachments,true,sources.slice(1));
  const [ids,setIds]=useState<string[]>([]),[range,setRange]=useState({start:0,end:0}),[instruction,setInstruction]=useState('');
  const [pending,setPending]=useState<RegenerationPlan|null>(null),[balance,setBalance]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[notice,setNotice]=useState<string|null>(null);
  const [generating,setGenerating]=useState(false);
  const [drafts,setDrafts]=useState<RegenerationDraft[]>([]),[review,setReview]=useState<RegenerationDraft|null>(null),[reload,setReload]=useState(0);
  const key=`regeneration:${target.data.id}`;
  const [received,setReceived]=useState<RegenerationDraft|null>(()=>{const held=receivedFor(key);return held?.kind==='regeneration'?held.draft:null;});
  const active=useRef(true),lock=useRef(false),controller=useRef<AbortController|null>(null);
  useEffect(()=>{active.current=true;return()=>{active.current=false;controller.current?.abort();};},[]);
  useEffect(()=>{let current=true;storage.list(target.data.workspaceId).then(rows=>{if(current)setDrafts(rows.filter(row=>row.plan.targetId===target.data.id));}).catch(()=>{if(current)setError('Could not open replacement drafts. Reopen this tool to retry.');});return()=>{current=false;};},[storage,target.data.workspaceId,target.data.id,reload]);
  useEffect(()=>{
    if(sources.length)return;
    let current=true;notes.getWorkspace(target.data.workspaceId).then(w=>{if(current&&w.note)setSources([{workspaceId:w.id,noteId:w.note.id,title:w.note.title,text:w.note.markdown,version:w.note.version,method:'ai'}]);}).catch(()=>{});return()=>{current=false;};
  },[notes,target.data.workspaceId,sources.length]);
  const report=(e:unknown)=>setError(e instanceof Error?e.message:'The operation could not finish. Your saved material is unchanged.');
  const refresh=async()=>{
    setBusy(true);setError(null);let missing=0;
    try{const latest=await Promise.all(selection.options.map(async old=>{try{const w=await notes.getWorkspace(old.workspaceId);if(!w.note||w.note.id!==old.noteId){missing++;return old;}return {...old,title:w.note.title,text:w.note.markdown,version:w.note.version};}catch{missing++;return old;}}));setSources(latest);setPending(null);setNotice(missing?'Some originals could not be opened; their saved copies are kept. Check the selected revisions and excerpts.':'Loaded the latest saved revisions. Choose the text to use; use full source to replace an older excerpt.');}catch(e){report(e);}finally{setBusy(false);}
  };
  const prepare=async()=>{
    if(lock.current||received)return;setError(null);
    try{const plan=makeRegenerationPlan(target,target.kind==='summary'?range:ids,selection.read(),instruction);lock.current=true;setBusy(true);const allowance=await fetchAllowance({fetch,online:()=>navigator.onLine,baseUrl:''});setBalance(allowance.remaining);setPending(plan);}catch(e){report(e);}finally{lock.current=false;setBusy(false);}
  };
  const confirm=async()=>{
    if(lock.current||!pending||received)return;lock.current=true;setBusy(true);setGenerating(true);setError(null);const plan=pending;setPending(null);controller.current=new AbortController();
    try{const draft=await requestRegeneration(plan,{fetch,online:()=>navigator.onLine},controller.current.signal);holdReceived(key,{kind:'regeneration',draft});if(active.current)setReceived(draft);try{const saved=await storage.receive(draft);forgetReceived(key);if(active.current){setReceived(null);setReview(saved);setReload(n=>n+1);}}catch{if(active.current)setError('The draft arrived but could not be saved on this device. Retry saving or download it; neither generates again.');}}
    catch(e){if(active.current)report(e);}finally{controller.current=null;lock.current=false;if(active.current){setBusy(false);setGenerating(false);}}
  };
  const saveReceived=async()=>{if(!received||lock.current)return;lock.current=true;setBusy(true);try{const saved=await storage.receive(received);forgetReceived(key);setReceived(null);setReview(saved);setError(null);setReload(n=>n+1);}catch(e){report(e);}finally{lock.current=false;setBusy(false);}};
  if(review)return <Review key={review.id} initial={review} storage={storage} onApplied={onApplied} onBack={()=>{setReview(null);setReload(n=>n+1);}}/>;
  const items=target.kind==='flashcards'?target.data.cards:target.kind==='quiz'?target.data.questions:[];
  const [one,many]=NOUN[target.kind];
  const locked=busy||Boolean(received)||Boolean(pending);
  const picked=target.kind==='summary'?range.end-range.start:ids.length;
  const step=(n:number,title:string,hint?:string)=><div className="flex items-baseline gap-2"><span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ux-notes-bg)] text-xs font-semibold text-[var(--ux-notes-ink)]">{n}</span><h3 className="m-0 text-base font-semibold">{title}</h3>{hint&&<span className="text-xs text-[var(--ux-muted)]">{hint}</span>}</div>;
  return <Studio
    label="Regenerate selected content"
    icon={<RefreshCw className="h-5 w-5"/>} iconClass={TINT[target.kind]}
    title="Regenerate selected content"
    subtitle={`Pick only the ${many} to improve. Replacements become a draft you review; everything else stays as saved.`}
    onClose={onBack} closeLabel="Back to editor" closeDisabled={busy}
    footer={!pending&&!received?<>
      <span className="min-w-0 flex-1 text-sm text-[var(--ux-muted)]">{target.kind==='summary'?(picked>0?`${picked} characters selected`:'Select a passage to replace'):`${picked} of 10 selected`} · up to 1 AI credit</span>
      <button type="button" className={primary} disabled={locked} onClick={()=>void prepare()}>Review regeneration cost</button>
    </>:undefined}
  >
    {drafts.length>0&&<section aria-label="Saved replacement drafts" className="flex flex-col gap-2 rounded-3xl bg-[var(--ux-notes-bg)] p-4 text-[var(--ux-notes-ink)]"><h3 className="m-0 text-sm font-semibold">Saved replacement drafts</h3>{drafts.map(d=><div key={d.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--ux-surface)] p-3 text-sm text-[var(--ux-ink)]"><span className="min-w-0 flex-1">{d.plan.items.length} selected {d.plan.items.length===1?one:many} · saved revision {d.plan.targetVersion}</span><button type="button" className={primary} disabled={busy||Boolean(received)} onClick={()=>setReview(d)}>Review replacements</button></div>)}</section>}
    {received&&<section role="alert" className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-4 text-sm text-amber-900"><p className="m-0">Received replacements are waiting to be saved. Do not generate them again.</p><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy} onClick={()=>void saveReceived()}>Retry saving received replacements</button><button type="button" className={button} onClick={()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(received,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='omnave-received-replacements.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Download received replacements</button></div></section>}
    <fieldset disabled={locked} className="flex min-w-0 flex-col gap-6">
      <legend className="sr-only">Choose what to replace</legend>
      <div className="flex flex-col gap-3">
        {step(1,target.kind==='summary'?'Select the passage to replace':`Choose the ${many} to replace`,target.kind==='summary'?undefined:`${ids.length} of 10 selected`)}
        {target.kind==='summary'?<label className="block text-sm">
          <span className="sr-only">Select a passage in this saved summary</span>
          <textarea aria-label="Saved summary text to select" readOnly className={`${field} min-h-48`} value={target.data.markdown} onSelect={e=>setRange({start:e.currentTarget.selectionStart,end:e.currentTarget.selectionEnd})}/>
          <span className="mt-1 block text-xs text-[var(--ux-muted)]">Drag across the words to replace. {range.end-range.start} characters selected.</span>
        </label>:<div className="grid max-h-[28rem] gap-2 overflow-auto sm:grid-cols-2">{items.map((item,index)=>{const on=ids.includes(item.id);return <label key={item.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition-colors motion-reduce:transition-none ${on?'border-[var(--ux-brand)] bg-[var(--ux-notes-bg)]':'border-[var(--ux-border)] bg-[var(--ux-surface)] hover:border-[var(--ux-notes-ink)]/40'}`}><input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--ux-brand)]" checked={on} disabled={!on&&ids.length>=10} onChange={e=>setIds(current=>e.target.checked?[...current,item.id]:current.filter(id=>id!==item.id))}/><span className="min-w-0 break-words"><span className="block text-xs text-[var(--ux-muted)]">{one[0].toUpperCase()+one.slice(1)} {index+1}</span>{'front' in item?item.front:item.prompt}</span></label>;})}</div>}
      </div>
      <div className="flex flex-col gap-3">
        {step(2,'Sources to check against')}
        <GenerationSourcePicker selection={selection} hideLegend/>
        <div className="flex flex-wrap items-center gap-2"><button type="button" className={`${button} min-h-[36px] px-3 text-xs`} onClick={()=>void refresh()}>Load latest saved source revisions</button>{notice&&<p role="status" className="m-0 text-xs text-[var(--ux-muted)]">{notice}</p>}</div>
      </div>
      <div className="flex flex-col gap-3">
        {step(3,'What should change?','Optional')}
        <textarea aria-label="Requested change" className={field} maxLength={300} value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder="For example: focus on applications, or make the explanation clearer."/>
      </div>
    </fieldset>
    {pending&&<section aria-label="Confirm selected regeneration" className="flex flex-col gap-3 rounded-3xl border border-[var(--ux-border)] p-4"><p className="m-0 text-base font-semibold">Ready to send · 1 AI credit</p><p className="m-0 text-sm">{pending.items.length} selected {pending.kind==='summary'?'passage':pending.items.length===1?one:many} · {balance} credits available. Only the selected content and the source text below are sent. Valid output uses one credit; a failed generation is refunded. Review and apply are separate steps.</p><Disclosure label="Exact selected content sent"><div className="flex flex-col gap-2">{pending.items.map(item=><pre key={item.id} className="m-0 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--ux-canvas)] p-3 text-sm">{text(item.value)}</pre>)}<p className="m-0 text-sm">Change request: {pending.instruction||'No extra instruction'}</p></div></Disclosure><GenerationSourcePreview source={pending.source}/><div className="flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy||balance<1} onClick={()=>void confirm()}>Confirm and generate replacements</button><button type="button" className={button} disabled={busy} onClick={()=>setPending(null)}>Cancel confirmation</button></div></section>}
    {busy&&<div className="flex flex-wrap items-center gap-3 rounded-3xl border border-[var(--ux-border)] p-4"><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--ux-brand)] border-t-transparent motion-reduce:animate-none"/><p role="status" className="m-0 flex-1 text-sm">Working… Your saved material is unchanged until you apply the draft.</p>{generating&&<button type="button" className={button} onClick={()=>controller.current?.abort()}>Cancel generation</button>}</div>}
    {error&&<p role="alert" className="m-0 text-sm text-red-700">{error}</p>}
  </Studio>;
}
