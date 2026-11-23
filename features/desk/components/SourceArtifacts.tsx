'use client';

import React, { createContext, useContext, useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { artifactSources, type ArtifactSource } from '../generation/artifactSource';
import type { RelatedStudyArtifact, StudyDraftStorage } from '../generation/storage';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { loadSourceRevisions, sourceRevisionKey, type SourceRevisionRef, type SourceRevisionState } from '../generation/sourceRevisions';
import { subscribeWorkspaceChanges } from '../storage/workspaceEvents';

import { PILL_PRIMARY, PILL_SECONDARY as button } from '@/components/ds/buttons';
import { Disclosure } from '@/components/ds/controls';
import { Layers } from 'lucide-react';
import { EmptyPreview, IconWell } from '@/components/ds/dashboard';

const GHOST_CARDS=[{front:'Chlorophyll',back:'Absorbs light energy'},{front:'Stomata',back:'Let carbon dioxide in'}];

const RevisionContext=createContext<{sources:ArtifactSource[];states:Record<string,SourceRevisionState>;sectionId:string}|null>(null);

function SingleSourceReference({source,state}:{source:ArtifactSource;state?:SourceRevisionState}) {
  const {navigate}=useDeskStorage();
  const status=state?.status;
  return <section aria-label="Study material source" className="flex flex-col gap-1 rounded-2xl bg-[var(--ux-canvas)] px-4 py-3 text-sm text-[var(--ux-ink)]">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="m-0 min-w-0 flex-1 basis-48 break-words font-semibold">From {source.title} <span className="font-normal text-[var(--ux-muted)]">· source revision {source.version}</span></p>
      {(status==='current'||status==='changed')&&<Link prefetch={false} href={`/desk/${source.workspaceId}`} className={`${button} min-h-[36px] px-3 text-xs`} onNavigate={event=>{event.preventDefault();navigate(`/desk/${source.workspaceId}`);}}>Open source note</Link>}
    </div>
    {status==='changed'&&<p role="status" className="m-0 text-xs text-amber-800">Out of date: {state?.currentVersion===source.version?'the source text differs from this saved snapshot.':`this material used revision ${source.version}; the source on this device is revision ${state?.currentVersion}.`} Your study material is kept exactly as you edited it.</p>}
    {status==='missing'&&<p className="m-0 text-xs text-[var(--ux-muted)]">The original note is not on this device. Its selected text is kept below.</p>}
    {status==='error'&&<p role="status" className="m-0 text-xs text-amber-800">Could not check this source revision. Its saved snapshot is still available; use Check source revisions to retry.</p>}
    <Disclosure label="View source snapshot"><pre className="m-0 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--ux-surface)] p-3 text-sm">{source.text}</pre></Disclosure>
  </section>;
}

export function SourceReference({source,children}:{source:ArtifactSource;children?:React.ReactNode}) {
  const {notes}=useDeskStorage();
  const [states,setStates]=useState<Record<string,SourceRevisionState>>({});
  const [reload,setReload]=useState(0);
  const sectionId=`source-revisions-${useId()}`;
  const sources=artifactSources(source);
  useEffect(()=>{
    let active=true,sequence=0;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const check=()=>{const request=++sequence;void loadSourceRevisions(source,notes.getWorkspace).then(next=>{if(active&&request===sequence)setStates(next);});};
    const schedule=()=>{clearTimeout(timer);timer=setTimeout(check,40);};
    const visible=()=>{if(document.visibilityState==='visible')schedule();};
    const unsubscribe=subscribeWorkspaceChanges(schedule);
    window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',visible);check();
    return()=>{active=false;clearTimeout(timer);unsubscribe();window.removeEventListener('focus',schedule);document.removeEventListener('visibilitychange',visible);};
  },[notes,source,reload]);
  const count=(status:SourceRevisionState['status'])=>sources.filter(item=>states[sourceRevisionKey(item)]?.status===status).length;
  return <RevisionContext.Provider value={{sources,states,sectionId}}>
    <section id={sectionId} aria-label="Recorded source revisions" className="mb-4 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="m-0 text-xs font-semibold text-[var(--ux-muted)]">{sources.length} source{sources.length===1?'':'s'} tracked{count('changed')>0?` · ${count('changed')} out of date`:''}{count('missing')>0?` · ${count('missing')} original unavailable`:''}{count('error')>0?` · ${count('error')} could not be checked`:''}</p><button type="button" className={`${button} min-h-[36px] px-3 text-xs`} onClick={()=>setReload(value=>value+1)}>Check source revisions</button></div>
      {sources.map(item=><SingleSourceReference key={sourceRevisionKey(item)} source={item} state={states[sourceRevisionKey(item)]}/>)}
    </section>
    {children}
  </RevisionContext.Provider>;
}

export function ItemSourceRevisions({sourceRefs,source}:{sourceRefs?:SourceRevisionRef[];source?:ArtifactSource}) {
  const [open,setOpen]=useState(false);
  if(!source)return <RecordedItemSourceRevisions sourceRefs={sourceRefs}/>;
  return <div className="my-2 rounded-2xl border border-[var(--ux-border)] px-3 text-sm"><button type="button" aria-expanded={open} onClick={()=>setOpen(value=>!value)} className="inline-flex min-h-11 items-center gap-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"><span aria-hidden="true">{open?'−':'+'}</span>Replacement source revisions ({artifactSources(source).length})</button>{open&&<SourceReference source={source}><RecordedItemSourceRevisions sourceRefs={sourceRefs}/></SourceReference>}</div>;
}

function RecordedItemSourceRevisions({sourceRefs}:{sourceRefs?:SourceRevisionRef[]}) {
  const context=useContext(RevisionContext);
  if(!context||!sourceRefs?.length)return null;
  const recorded=sourceRefs.map(ref=>({ref,source:context.sources.find(source=>sourceRevisionKey(source)===sourceRevisionKey(ref)),state:context.states[sourceRevisionKey(ref)]}));
  const changed=recorded.some(item=>item.state?.status==='changed');
  return <Disclosure className="my-1 text-xs text-[var(--ux-muted)]" label={<>Recorded sources ({sourceRefs.length}){changed&&<span className="text-amber-800"> · Out of date</span>}</>}>
    <p className="m-0">Recorded at creation. Manual edits do not change these source records automatically.</p>
    <ul className="list-disc space-y-1 pl-4">{recorded.map(({ref,source,state})=><li key={sourceRevisionKey(ref)} className="break-words">{source?.title??'Source snapshot unavailable'} · revision {ref.version}{state?.status==='changed'?` · source differs (now ${state.currentVersion})`:state?.status==='missing'?' · original unavailable':state?.status==='error'?' · could not check current revision':state?.status==='current'?' · current':' · checking'}</li>)}</ul>
    <a href={`#${context.sectionId}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--ux-brand)] underline">View recorded snapshots</a>
  </Disclosure>;
}

export function SourceArtifacts({store,source,kind,onReturn,onMake}:{store:StudyDraftStorage;source:ArtifactSource;kind:RelatedStudyArtifact['kind'];onReturn?:()=>void;onMake?:()=>void}) {
  const {navigate}=useDeskStorage();
  const [items,setItems]=useState<RelatedStudyArtifact[]|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    store.related(source.workspaceId,source.noteId).then(rows=>{if(active)setItems(rows.filter(row=>row.kind===kind));}).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[store,source.workspaceId,source.noteId,source.version,kind]);
  if(failed)return <p role="alert" className="text-sm text-red-700">Linked study material could not be opened. Reload to try again.</p>;
  if(!items)return <p role="status" className="text-sm text-[var(--ux-muted)]">Opening linked study material…</p>;
  if(!items.length)return kind==='flashcards'?<section aria-label="Flashcard sets from this note" className="rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)]">
    <EmptyPreview title="No flashcard sets yet" text="Make them from your note for free, or write them with AI. Sets made from this note appear here." action={<div className="flex flex-wrap justify-center gap-2">{onMake&&<button type="button" className={PILL_PRIMARY} onClick={onMake}>Make flashcards</button>}{onReturn&&<button type="button" className={button} onClick={onReturn}>Return to note</button>}</div>}>
      <div className="space-y-2">{GHOST_CARDS.map(card=><div key={card.front} className="flex items-center gap-3 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2.5 text-left text-sm"><IconWell tone="cards" size="md"><Layers className="h-4 w-4"/></IconWell><span className="min-w-0 flex-1 truncate font-semibold">{card.front}</span><span className="truncate text-[var(--ux-muted)]">{card.back}</span></div>)}</div>
    </EmptyPreview>
  </section>:null;
  return <section aria-label={`${kind} from this note`} className="mb-4 space-y-2"><h2 className="text-base font-semibold">{kind==='flashcards'?'Flashcard sets':kind==='quiz'?'Quizzes':'Summaries'} from this note</h2>{items.map(item=><div key={item.workspaceId} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4"><span className="text-sm font-semibold">{item.title}{item.source.version!==source.version&&<span className="ml-2 text-xs font-normal text-amber-800">Out of date · source revision {item.source.version}</span>}</span><Link prefetch={false} href={`/desk/${item.workspaceId}?tab=${kind}`} className={button} onNavigate={event=>{event.preventDefault();navigate(`/desk/${item.workspaceId}?tab=${kind}`);}}>Open {kind}</Link></div>)}</section>;
}
