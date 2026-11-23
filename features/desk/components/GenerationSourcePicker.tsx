'use client';

import React, { useEffect, useState } from 'react';
import { artifactSources, sourceText, type ArtifactSource } from '../generation/artifactSource';
import { selectGenerationSources } from '../generation/sourceSelection';
import type { AttachedSource } from '../sources/model';
import type { WorkspaceSourceStorage } from '../sources/storage';

import { PILL_GHOST, PILL_SECONDARY as button } from '@/components/ds/buttons';
import { Disclosure } from '@/components/ds/controls';
const LIMIT=12000;
const excerptFor=(source:ArtifactSource)=>source.text.length<=12000?source.text:'';

export function useGenerationSources(primary:ArtifactSource|undefined,workspaceId:string,storage:WorkspaceSourceStorage|undefined,primarySaved:boolean,recorded:ArtifactSource[]=[]) {
  const [attached,setAttached]=useState<AttachedSource[]>([]);
  const [loading,setLoading]=useState(Boolean(storage));
  const [error,setError]=useState<string|null>(null);
  const [reload,setReload]=useState(0);
  const [choices,setChoices]=useState<Record<string,{selected:boolean;text:string}>>(()=>primary?{[primary.workspaceId]:{selected:true,text:excerptFor(primary)}}:{});
  useEffect(()=>{
    if(!storage)return;
    let active=true;
    storage.load(workspaceId).then(view=>{
      if(active){setAttached(view.attachedSources);setError(null);setLoading(false);}
    }).catch(()=>{if(active){setError('Attached sources could not be opened. Reload them before generating.');setLoading(false);}});
    return()=>{active=false;};
  },[storage,workspaceId,reload]);
  const candidates:ArtifactSource[]=[...(primary?[primary]:[]),...recorded,...attached.map(source=>({...source,method:'ai' as const}))];
  const options=candidates.filter((source,index)=>candidates.findIndex(s=>s.workspaceId===source.workspaceId)===index);
  const choice=(source:ArtifactSource)=>choices[source.workspaceId]??{selected:false,text:excerptFor(source)};
  const selected=options.filter(source=>choice(source).selected);
  const update=(source:ArtifactSource,change:Partial<{selected:boolean;text:string}>)=>setChoices(current=>({...current,[source.workspaceId]:{...choice(source),...change}}));
  const read=()=>{
    if(loading)throw new Error('Wait for the attached sources to open.');
    if(error)throw new Error(error);
    if(primary&&!primarySaved&&selected.some(source=>source.workspaceId===primary.workspaceId))throw new Error('Wait for the selected current note to finish saving, or unselect it.');
    return selectGenerationSources(options,selected.map(source=>({workspaceId:source.workspaceId,text:choice(source).text})));
  };
  let characters=selected.reduce((sum,source)=>sum+choice(source).text.trim().length,0);
  if(selected.length>1){const [first,...rest]=selected.map(source=>({...source,text:choice(source).text.trim()}));characters=sourceText({...first,additionalSources:rest}).length;}
  return {primary,primarySaved,workspaceId,options,choice,update,selected,characters,read,loading,error,reload:()=>{setLoading(true);setReload(value=>value+1);}};
}

export function GenerationSourcePicker({selection,hideLegend=false}:{selection:ReturnType<typeof useGenerationSources>;
  /** The page already shows its own heading for this step; keep the legend for screen readers only. */
  hideLegend?:boolean}) {
  const over=selection.characters>LIMIT;
  return <fieldset className="flex min-w-0 flex-col gap-3">
    <legend className={hideLegend?'sr-only':'mb-2 text-sm font-semibold'}>Sources to use</legend>
    {/* How much text is selected, against the limit. */}
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap justify-between gap-2 text-xs text-[var(--ux-muted)]"><span>{selection.selected.length} of 5 sources</span><span className={over?'font-semibold text-red-700':''}>{selection.characters.toLocaleString()} / {LIMIT.toLocaleString()} characters</span></div>
      <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ux-border)]"><div className={`h-full rounded-full ${over?'bg-red-600':'bg-[var(--ux-brand)]'}`} style={{width:`${Math.min(100,(selection.characters/LIMIT)*100)}%`}}/></div>
      <p className="m-0 text-xs text-[var(--ux-muted)]">Pick at least 80 characters, source labels included. Long sources need a shorter excerpt; nothing is cut automatically.</p>
    </div>
    {selection.loading&&<p role="status" className="m-0 text-sm">Opening attached source copies…</p>}
    {selection.error&&<p role="alert" className="m-0 text-sm text-red-700">{selection.error}</p>}
    <div className="flex flex-col gap-2">
      {selection.options.map(source=>{
        const value=selection.choice(source);
        const isPrimary=source.workspaceId===selection.primary?.workspaceId;
        const kind=isPrimary&&source.workspaceId===selection.workspaceId?'Current note':'Saved source copy';
        return <div key={source.workspaceId} className={`flex min-w-0 flex-col gap-1 rounded-2xl border bg-[var(--ux-surface)] px-3 py-2 ${value.selected?'border-[var(--ux-brand)]':'border-[var(--ux-border)]'}`}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="h-4 w-4 shrink-0 accent-[var(--ux-brand)]" checked={value.selected} disabled={!value.selected&&selection.selected.length>=5} onChange={event=>selection.update(source,{selected:event.target.checked})}/>
            <span className="min-w-0 flex-1 break-words"><span className="font-semibold">Use {source.title}</span><span className="block text-xs text-[var(--ux-muted)]">{kind} · revision {source.version} · {source.text.length.toLocaleString()} characters</span></span>
          </label>
          {isPrimary&&!selection.primarySaved&&<p role="status" className="m-0 text-xs text-amber-800">The current note has unsaved changes.</p>}
          {value.selected?<Disclosure key="text" defaultOpen={!value.text.trim()} label={value.text.trim()?`Text to send · ${value.text.trim().length.toLocaleString()} characters`:'Choose the text to send'}>
            <div className="flex flex-col items-start gap-2 pb-2">
              <label className="w-full text-xs font-semibold">Selected text from {source.title}<textarea aria-label={`Selected text from ${source.title}`} className="mt-1 min-h-[140px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[var(--ux-brand)]" maxLength={LIMIT} value={value.text} onChange={event=>selection.update(source,{text:event.target.value})}/></label>
              <button type="button" className={`${button} min-h-[36px] px-3 text-xs`} disabled={source.text.length>LIMIT} onClick={()=>selection.update(source,{text:source.text})}>Use full source</button>
            </div>
          </Disclosure>:<Disclosure key="preview" label="Preview source"><pre className="m-0 mb-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-[var(--ux-canvas)] p-3 text-xs">{source.text}</pre></Disclosure>}
        </div>;
      })}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <p className="m-0 flex-1 basis-56 text-xs text-[var(--ux-muted)]">Only checked sources and their selected text are sent. Attached copies stay at their saved revisions; update them in Attached sources to use newer text.</p>
      <button type="button" className={`${PILL_GHOST} min-h-[36px] px-3 text-xs`} onClick={selection.reload} disabled={selection.loading}>Reload attached sources</button>
    </div>
  </fieldset>;
}

export function GenerationSourcePreview({source}:{source:ArtifactSource}) {
  return <div className="flex flex-col gap-1">
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-xs">{artifactSources(source).map(item=><li key={item.workspaceId} className="break-words rounded-full bg-[var(--ux-canvas)] px-3 py-1 font-semibold">{item.title} · revision {item.version}</li>)}</ul>
    <Disclosure label="Exact text that will be sent"><textarea readOnly aria-label="Exact text that will be sent" className="min-h-[160px] w-full rounded-xl border border-[var(--ux-border)] bg-[var(--ux-canvas)] p-3 text-sm" value={sourceText(source)}/></Disclosure>
  </div>;
}
