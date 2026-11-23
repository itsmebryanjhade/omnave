'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fetchAllowance } from '../drafts/cloudDraftClient';
import { planStudyGeneration, type StudyDraft, type StudyGenerationPlan, type StudyKind, type StudyReply, type SummaryStyle } from '../generation/model';
import type { ArtifactSource } from '../generation/artifactSource';
import type { StudyDraftStorage } from '../generation/storage';
import { requestStudyDraft } from '../generation/client';
import { holdReceived, receivedFor, forgetReceived } from '../generation/recovery';
import { useNoteAutosave } from '../useNoteAutosave';
import type { NoteSource, SaveNoteInput } from '../types';
import type { ManualQuizDifficulty, ManualQuizQuestionType } from '../quizzes/model';
import { ManualQuizEditor } from './ManualQuizEditor';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { GenerationSourcePicker, GenerationSourcePreview, useGenerationSources } from './GenerationSourcePicker';
import { SourceReference } from './SourceArtifacts';

import { AlignLeft, HelpCircle } from 'lucide-react';
import { PILL_PRIMARY as primary, PILL_SECONDARY as button } from '@/components/ds/buttons';
import { Segmented, Studio, ToggleChip } from '@/components/ds/controls';
const field = 'min-h-[44px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-base text-[var(--ux-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--ux-brand)]';
const TYPES:ManualQuizQuestionType[]=['multiple-choice','true-false','short-answer'];
const TYPE_LABEL:Record<ManualQuizQuestionType,string>={'multiple-choice':'Multiple choice','true-false':'True or false','short-answer':'Identification / short answer'};
const DIFFICULTIES=[{value:'easy',label:'Easy'},{value:'moderate',label:'Moderate'},{value:'hard',label:'Hard'},{value:'mixed',label:'Mixed'}] as const;
const STYLES=[{value:'concise',label:'Concise',hint:'Key points'},{value:'detailed',label:'Detailed',hint:'Fuller notes'},{value:'outline',label:'Outline',hint:'Headings and bullets'},{value:'custom',label:'Custom',hint:'Your format'}] as const;
const asNote=(draft:StudyDraft):NoteSource=>({id:draft.id,workspaceId:draft.plan.workspaceId??draft.plan.source.workspaceId,title:draft.reply.title,markdown:JSON.stringify(draft.reply),version:draft.version,updatedAt:draft.updatedAt});

function StudyDraftReview({draft,store,onAccepted,onBack,onDirty}:{draft:StudyDraft;store:StudyDraftStorage;onAccepted:(id:string,kind:StudyKind)=>void;onBack:()=>void;onDirty:(dirty:boolean)=>void}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const accepting=useRef(false);
  const save=useCallback(async(input:SaveNoteInput)=>
    asNote(await store.saveEdits(input.sourceId,JSON.parse(input.markdown),input.expectedVersion)),[store]);
  const {state,dispatch,retry}=useNoteAutosave({initialNote:asNote(draft),saveNote:save,onlineTarget:null});
  const reply=JSON.parse(state.markdown) as StudyReply;
  useEffect(()=>{onDirty(state.saveState!=='saved');return()=>onDirty(false);},[state.saveState,onDirty]);
  const change=(next:StudyReply)=>dispatch({type:'EDIT',title:next.title,markdown:JSON.stringify(next)});
  const accept=async()=>{
    if(accepting.current||state.saveState!=='saved')return;
    accepting.current=true;setBusy(true);setError(null);
    try{const id=await store.accept(draft.id,state.note.version);onAccepted(id,draft.plan.kind);}
    catch(failure){setError(failure instanceof Error?failure.message:'Could not accept this draft. Your saved draft is unchanged.');}
    finally{accepting.current=false;setBusy(false);}
  };
  return <SourceReference source={draft.plan.source}><div className="flex flex-col gap-4">
    <p className="m-0 text-sm text-[var(--ux-muted)]">AI can make mistakes. Check the draft against the source, then edit or accept it. Accepting creates a new study workspace and keeps your existing work.</p>
    {'questions' in reply ? <ManualQuizEditor
      quiz={{id:draft.id,...reply}} isSaved={state.saveState==='saved'&&!busy} savedLabel="Draft saved on this device" isSaving={state.saveState==='saving'||busy}
      saveLabel="Save draft edits" startLabel="Accept and open quiz" hasConflict={state.saveState==='conflict'} validationMessage={state.errorMessage}
      onChange={(quiz)=>change({title:quiz.title,questions:quiz.questions})} onSave={retry} onReload={onBack} onStart={()=>void accept()}
    /> : <div className="space-y-3">
      <label className="block text-sm font-semibold">Summary title<input aria-label="Generated summary title" className={`${field} mt-1`} value={reply.title} onChange={(e)=>change({...reply,title:e.target.value})} disabled={busy}/></label>
      <label className="block text-sm font-semibold">Summary draft<textarea aria-label="Generated summary draft" className={`${field} mt-1 min-h-[240px]`} value={reply.markdown} onChange={(e)=>change({...reply,markdown:e.target.value})} disabled={busy}/></label>
      <p role="status" className="m-0 text-sm text-[var(--ux-muted)]">{state.saveState==='saved'?'Draft saved on this device':state.errorMessage||'Saving your draft edits…'}</p>
      <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={retry} disabled={busy||state.saveState==='saving'}>Retry saving edits</button><button type="button" className={primary} disabled={busy||state.saveState!=='saved'} onClick={()=>void accept()}>Accept and open summary</button></div>
    </div>}
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="button" className={`${button} self-start`} disabled={busy||state.saveState!=='saved'} onClick={onBack}>Back to saved drafts</button>
  </div></SourceReference>;
}

export function StudyGenerationPanel({kind,source,sourceSaved,store,onClose,onAccepted}:{kind:StudyKind;source:ArtifactSource;sourceSaved:boolean;store:StudyDraftStorage;onClose:()=>void;onAccepted:(id:string,kind:StudyKind)=>void}) {
  const {notes}=useDeskStorage();
  const sourceSelection=useGenerationSources(source,source.workspaceId,notes.attachments,sourceSaved);
  const [count,setCount]=useState(5);
  const [types,setTypes]=useState<ManualQuizQuestionType[]>([...TYPES]);
  const [difficulty,setDifficulty]=useState<ManualQuizDifficulty|'mixed'>('moderate');
  const [style,setStyle]=useState<SummaryStyle>('concise');
  const [instruction,setInstruction]=useState('');
  const [pending,setPending]=useState<StudyGenerationPlan|null>(null);
  const [balance,setBalance]=useState<number|null>(null);
  const [busy,setBusy]=useState(false);
  const [reviewDirty,setReviewDirty]=useState(false);
  const [running,setRunning]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const [drafts,setDrafts]=useState<StudyDraft[]>([]);
  const [selected,setSelected]=useState<StudyDraft|null>(null);
  const [reload,setReload]=useState(0);
  const recoveryKey=`study:${kind}:${source.workspaceId}`;
  const [received,setReceived]=useState<StudyDraft|null>(()=>{const item=receivedFor(recoveryKey);return item?.kind==='study'?item.draft:null;});
  const controller=useRef<AbortController|null>(null);
  const inFlight=useRef(false);
  useEffect(()=>{
    let active=true;
    store.list(source.workspaceId).then(list=>{if(active)setDrafts(list.filter(d=>d.plan.kind===kind));}).catch(()=>{if(active)setError('Saved drafts could not be opened. Reload to try again.');});
    return()=>{active=false;controller.current?.abort();};
  },[store,source.workspaceId,kind,reload]);
  const fail=(failure:unknown)=>setError(failure instanceof Error?failure.message:'The request failed. Your existing work is unchanged.');
  const quote=async()=>{
    if(inFlight.current||received)return;
    inFlight.current=true;setBusy(true);setError(null);
    try{
      const plan=planStudyGeneration({kind,workspaceId:source.workspaceId,source:sourceSelection.read(),count,types,difficulty,style,instruction});
      const allowance=await fetchAllowance({fetch,online:()=>navigator.onLine,baseUrl:''});
      setBalance(allowance.remaining);setPending(plan);
    }catch(failure){fail(failure);}finally{inFlight.current=false;setBusy(false);}
  };
  const persist=async(draft:StudyDraft)=>{
    const saved=await store.receive(draft);
    forgetReceived(recoveryKey);setReceived(null);setSelected(saved);setReload(n=>n+1);
  };
  const confirm=async()=>{
    if(inFlight.current||!pending||received)return;
    inFlight.current=true;setBusy(true);setError(null);
    const abort=new AbortController();controller.current=abort;setRunning(true);
    try{
      const draft=await requestStudyDraft(pending,{fetch,online:()=>navigator.onLine},abort.signal);
      holdReceived(recoveryKey,{kind:'study',draft});setReceived(draft);
      await persist(draft);
    }catch(failure){fail(failure);}finally{controller.current=null;inFlight.current=false;setBusy(false);setRunning(false);setPending(null);}
  };
  const retrySave=async()=>{
    if(!received||inFlight.current)return;
    inFlight.current=true;setBusy(true);setError(null);
    try{await persist(received);}catch(failure){fail(failure);}finally{inFlight.current=false;setBusy(false);}
  };
  const download=()=>{
    if(!received)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(received,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`omnave-${kind}-recovery.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const quiz=kind==='quiz';
  const choosing=!selected&&!pending&&!busy&&!received;
  return <Studio
    label={`Generate ${kind}`}
    icon={quiz?<HelpCircle className="h-5 w-5"/>:<AlignLeft className="h-5 w-5"/>}
    iconClass={quiz?'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]':'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]'}
    title={quiz?'Generate a practice quiz':'Generate a summary'}
    subtitle="With AI, online. You review the draft before anything is added."
    onClose={onClose} closeLabel="Close generation" closeDisabled={busy||Boolean(received)||reviewDirty}
    footer={choosing?<><span className="min-w-0 flex-1 text-xs text-[var(--ux-muted)]">Next you see the exact text and the credit cost. Nothing is sent yet.</span><button type="button" className={primary} disabled={sourceSelection.loading||(quiz&&types.length===0)} onClick={()=>void quote()}>Review source and credit cost</button></>:undefined}
  >
    {selected ? <StudyDraftReview key={`${selected.id}:${selected.version}`} draft={selected} store={store} onAccepted={onAccepted} onDirty={setReviewDirty} onBack={()=>{setSelected(null);setReload(n=>n+1);}}/> : <>
      {drafts.length>0&&<div className="flex flex-col gap-2 rounded-3xl bg-[var(--ux-notes-bg)] p-4 text-[var(--ux-notes-ink)]"><h3 className="m-0 text-sm font-semibold">Saved drafts to review</h3>{drafts.map(draft=><div key={draft.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--ux-surface)] p-3 text-[var(--ux-ink)]"><span className="min-w-0 flex-1 text-sm">{draft.reply.title} · source revision {draft.plan.source.version}</span><button type="button" className={primary} disabled={busy||Boolean(received)} onClick={()=>setSelected(draft)}>Review draft</button><button type="button" className={button} disabled={busy} onClick={()=>{if(window.confirm('Discard this saved AI draft? Your original study material is kept.'))void store.discard(draft.id).then(()=>setReload(n=>n+1)).catch(fail);}}>Discard draft</button></div>)}</div>}
      <p className="m-0 text-sm text-[var(--ux-muted)]">Your selected source text is sent to an AI provider. One completed draft uses 1 AI credit; a failed generation is refunded. Your original note is kept.</p>
      {choosing&&<div className="flex flex-col gap-5 rounded-3xl bg-[var(--ux-canvas)] p-4">
        {quiz?<>
          <div className="flex flex-col gap-2"><p className="m-0 text-sm font-semibold">How many questions?</p><Segmented label="Questions" value={count} onChange={setCount} options={[{value:5,label:'5'},{value:10,label:'10'}]}/></div>
          <div className="flex flex-col gap-2"><p className="m-0 text-sm font-semibold">Difficulty</p><Segmented label="Difficulty" value={difficulty} onChange={setDifficulty} options={DIFFICULTIES}/></div>
          <div className="flex flex-col gap-2"><p id="question-types" className="m-0 text-sm font-semibold">Question types</p><div role="group" aria-labelledby="question-types" className="flex flex-wrap gap-2">{TYPES.map(type=><ToggleChip key={type} pressed={types.includes(type)} onChange={on=>setTypes(current=>on?[...current,type]:current.filter(t=>t!==type))}>{TYPE_LABEL[type]}</ToggleChip>)}</div>{types.length===0&&<p role="status" className="m-0 text-xs text-amber-800">Pick at least one question type.</p>}</div>
        </>:<div className="flex flex-col gap-2">
          <p className="m-0 text-sm font-semibold">Summary style</p><Segmented label="Summary style" value={style} onChange={setStyle} options={STYLES}/>
          {style==='custom'&&<label className="mt-2 block text-sm font-semibold">Format preference<input className={`${field} mt-1`} maxLength={300} value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder="For example: a table comparing the main ideas"/></label>}
        </div>}
        <GenerationSourcePicker selection={sourceSelection}/>
      </div>}
      {pending&&!busy&&<div className="flex flex-col gap-3 rounded-3xl border border-[var(--ux-border)] p-4"><p className="m-0 text-base font-semibold">Ready to send · up to 1 AI credit</p><p className="m-0 text-sm">{pending.kind==='quiz'?`${pending.count} questions`:`${pending.style} summary`} · {balance} credits available.</p><GenerationSourcePreview source={pending.source}/><div className="flex flex-wrap gap-2"><button type="button" className={primary} disabled={(balance??0)<1} onClick={()=>void confirm()}>Confirm and generate</button><button type="button" className={button} onClick={()=>setPending(null)}>Cancel</button></div></div>}
      {busy&&<div className="flex flex-wrap items-center gap-3 rounded-3xl border border-[var(--ux-border)] p-4"><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--ux-brand)] border-t-transparent motion-reduce:animate-none"/><p role="status" className="m-0 flex-1 text-sm">{running?'Generating your draft… this can take a minute.':'Opening or saving your draft…'}</p>{running&&<button type="button" className={button} onClick={()=>controller.current?.abort()}>Cancel generation</button>}</div>}
      {received&&<div role="alert" className="flex flex-col gap-3 rounded-3xl bg-amber-50 p-4 text-sm text-amber-900"><p className="m-0">Your received draft has not been saved to the Library. Keep this tab open and save or download it. Retrying this save uses no AI credits.</p><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={busy} onClick={()=>void retrySave()}>Retry saving draft</button><button type="button" className={button} onClick={download}>Download received draft</button></div></div>}
    </>}
    {error&&<div role="alert" className="text-sm text-red-700">{error} {/sign.?in/i.test(error)&&<Link href="/login" className="font-semibold underline">Sign in</Link>}</div>}
  </Studio>;
}
