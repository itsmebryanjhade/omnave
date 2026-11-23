'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useDeskStorage } from '../storage/DeskStorageProvider';
import { MAX_ATTACHED_SOURCES } from '../sources/model';
import type { WorkspaceSourceStorage, WorkspaceSourceView } from '../sources/storage';
import { Paperclip } from 'lucide-react';
import { IconWell } from '@/components/ds/dashboard';

import { PILL_PRIMARY, PILL_SECONDARY as button } from '@/components/ds/buttons';

function SourcesPanel({workspaceId,storage}:{workspaceId:string;storage:WorkspaceSourceStorage}) {
  const {navigate} = useDeskStorage();
  const [view,setView] = useState<WorkspaceSourceView|null>(null);
  const [error,setError] = useState<string|null>(null);
  const [editing,setEditing] = useState(false);
  const [selected,setSelected] = useState<string[]>([]);
  const [search,setSearch] = useState('');
  const [busy,setBusy] = useState(false);
  const [conflict,setConflict] = useState(false);
  const [reload,setReload] = useState(0);
  const writing = useRef(false);
  useEffect(() => {
    let active = true;
    storage.load(workspaceId).then(next => {
      if (!active) return;
      setView(next);setSelected(next.attachedSources.map(source=>source.workspaceId));setConflict(false);setError(null);
    }).catch(failure => {if(active)setError(failure instanceof Error?failure.message:'Sources could not be opened.');});
    return () => {active=false;};
  },[storage,workspaceId,reload]);

  const save = async (ids:string[],refreshId?:string) => {
    if (!view || writing.current) return;
    writing.current=true;setBusy(true);setError(null);
    try {
      const next = await storage.save(workspaceId,ids,view.version,refreshId);
      setView(next);setSelected(next.attachedSources.map(source=>source.workspaceId));setEditing(false);setSearch('');
    } catch(failure) {
      setConflict(failure instanceof Error && 'code' in failure && failure.code==='SOURCE_VERSION_CONFLICT');
      setError(failure instanceof Error?failure.message:'Sources could not be saved. Your selection is kept.');
    } finally {writing.current=false;setBusy(false);}
  };
  const choices = view ? [...view.candidates,...view.attachedSources.filter(source=>!view.candidates.some(candidate=>candidate.workspaceId===source.workspaceId))] : [];
  const count=view?.attachedSources.length??0;
  // One row: icon, title and one line of help, then the button. The help line says what attaching does and does not do.
  return <section aria-label="Workspace sources" className="flex flex-col gap-3 rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] p-4 text-[var(--ux-ink)] sm:px-5">
    <div className="flex flex-wrap items-center gap-3">
      <IconWell tone="import" size="md"><Paperclip className="h-4 w-4" aria-hidden="true"/></IconWell>
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="m-0 text-sm font-semibold">Attached sources{count>0?` (${count})`:''}</h2>
        <p className="m-0 text-xs leading-5 text-[var(--ux-muted)]">{count>0?'Text copies saved on this device for reference. Detaching keeps the original.':'None yet. Attach notes or documents from this device’s Library as reference text; nothing is generated.'}</p>
      </div>
      {!editing&&<button type="button" className={button} disabled={!view||busy||conflict} onClick={()=>setEditing(true)}>{count>0?'Manage sources':'Add sources'}</button>}
    </div>
    {!view&&!error&&<p role="status" className="text-sm">Opening sources…</p>}
    {view&&!editing&&view.attachedSources.map(source=>{
      const current=view.candidates.find(candidate=>candidate.workspaceId===source.workspaceId&&candidate.noteId===source.noteId);
      const changed=current&&current.version!==source.version;
      const href=`/desk/${source.workspaceId}`;
      return <div key={source.workspaceId} className="flex flex-col gap-2 rounded-2xl border border-[var(--ux-border)] p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0"><p className="m-0 break-words text-sm font-semibold">{source.title}</p><p className="m-0 text-xs text-[var(--ux-muted)]">Saved source revision {source.version}</p></div>
          <div className="flex flex-wrap gap-2">
            {current&&<Link prefetch={false} href={href} className={button} onNavigate={event=>{event.preventDefault();navigate(href);}}>Open source</Link>}
            {changed&&<button type="button" className={button} disabled={busy||conflict} onClick={()=>void save(view.attachedSources.map(item=>item.workspaceId),source.workspaceId)}>Update saved copy</button>}
            <button type="button" className={button} disabled={busy||conflict} onClick={()=>void save(view.attachedSources.filter(item=>item.workspaceId!==source.workspaceId).map(item=>item.workspaceId))}>Detach {source.title}</button>
          </div>
        </div>
        {changed&&<p role="status" className="m-0 text-xs text-amber-800">The original changed. This saved copy stays at revision {source.version} until you update it.</p>}
        {!current&&<p className="m-0 text-xs text-[var(--ux-muted)]">The original is unavailable here. Its attached text copy remains readable.</p>}
        <details><summary className="min-h-11 cursor-pointer text-sm">Read attached text: {source.title}</summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-sm">{source.text||'This source was empty when attached.'}</pre></details>
      </div>;
    })}
    {view&&editing&&<div className="flex flex-col gap-3">
      <label className="block text-sm font-semibold">Find a Library source<input type="search" className="mt-1 min-h-11 w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-canvas)] px-3 font-normal focus:outline-none focus:ring-2 focus:ring-[var(--ux-brand)]" value={search} disabled={busy} onChange={event=>setSearch(event.target.value)}/></label>
      <p className="m-0 text-xs text-[var(--ux-muted)]">{selected.length} of {MAX_ATTACHED_SOURCES} selected. Import new documents into the Library first; originals stay there.</p>
      <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--ux-border)] p-2">
        {choices.filter(source=>source.title.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(source=><label key={source.workspaceId} className="flex min-h-11 items-center gap-3 px-2 text-sm"><input type="checkbox" checked={selected.includes(source.workspaceId)} disabled={busy||(!selected.includes(source.workspaceId)&&selected.length>=MAX_ATTACHED_SOURCES)} onChange={event=>setSelected(ids=>event.target.checked?[...ids,source.workspaceId]:ids.filter(id=>id!==source.workspaceId))}/><span className="break-words">{source.title}</span></label>)}
        {!choices.some(source=>source.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()))&&<p role="status" className="px-2 text-sm text-[var(--ux-muted)]">No matching saved notes or ready documents.</p>}
      </div>
      <div className="flex flex-wrap gap-2"><button type="button" className={PILL_PRIMARY} disabled={busy||conflict} onClick={()=>void save(selected)}>{busy?'Saving sources…':'Save sources'}</button><button type="button" className={button} disabled={busy} onClick={()=>{setEditing(false);setSelected(view.attachedSources.map(source=>source.workspaceId));setSearch('');}}>Cancel</button></div>
    </div>}
    {error&&<div role="alert" className="flex flex-col items-start gap-2 text-sm text-red-700"><p className="m-0">{error}</p><button type="button" className={button} disabled={busy} onClick={()=>{setEditing(false);setReload(value=>value+1);}}>Reload sources</button></div>}
    {/* Live region stays mounted; it only takes space while it has something to say. */}
    {view&&<p role="status" className="m-0 text-xs text-[var(--ux-muted)] empty:-mt-3">{busy?'Saving sources…':error?'Your previously saved sources are unchanged.':editing?'Save sources to keep your selection.':''}</p>}
  </section>;
}

export function WorkspaceSources({workspaceId}:{workspaceId:string}) {
  const {notes}=useDeskStorage();
  return notes.attachments?<SourcesPanel key={workspaceId} workspaceId={workspaceId} storage={notes.attachments}/>:null;
}
