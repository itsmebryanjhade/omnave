import { artifactSources, normalizeArtifactSource, type ArtifactSource } from '#artifact-source';
import { isValidNoteId, LocalNoteError } from '#note-model';
import type { NoteSource, WorkspaceDetail } from '../types';

export interface SourceRevisionRef { workspaceId: string; noteId: string; version: number }
export type SourceRevisionStatus = 'current' | 'changed' | 'missing' | 'error';
export interface SourceRevisionState { status: SourceRevisionStatus; currentVersion?: number }
const invalid = () => new LocalNoteError('INVALID_SOURCE_REVISION','A recorded source revision is invalid or its snapshot is missing.');
const space = (text:string) => text.replace(/\s+/g,' ').trim().toLowerCase();
export const sourceRevisionKey = (source:SourceRevisionRef) => `${source.workspaceId.toLowerCase()}:${source.noteId.toLowerCase()}:${source.version}`;

export function normalizeSourceRefs(raw:unknown):SourceRevisionRef[]|undefined {
  if(raw===undefined)return undefined;
  if(!Array.isArray(raw)||raw.length>5)throw invalid();
  const seen=new Set<string>();
  return raw.map((source:SourceRevisionRef)=>{
    if(!source||!isValidNoteId(source.workspaceId)||!isValidNoteId(source.noteId)||!Number.isSafeInteger(source.version)||source.version<1)throw invalid();
    const key=sourceRevisionKey(source);if(seen.has(key))throw invalid();seen.add(key);
    return {workspaceId:source.workspaceId,noteId:source.noteId,version:source.version};
  });
}

/** Quotes identify recorded evidence; without a quote these are the inputs supplied, not proof of support. */
export function refsForSources(source:ArtifactSource,quote?:string):SourceRevisionRef[] {
  return artifactSources(source).filter(item=>quote===undefined||(space(quote).length>0&&space(item.text).includes(space(quote))))
    .map(({workspaceId,noteId,version})=>({workspaceId,noteId,version}));
}

export function assertSourceRefsResolve(items:Array<{sourceRefs?:SourceRevisionRef[];source?:ArtifactSource}>,source:ArtifactSource|undefined):void {
  for(const item of items){
    const own=normalizeArtifactSource(item.source)??source;
    const snapshots=new Set(own?artifactSources(own).map(sourceRevisionKey):[]);
    for(const ref of normalizeSourceRefs(item.sourceRefs)??[])if(!snapshots.has(sourceRevisionKey(ref)))throw invalid();
  }
}

export function compareSourceRevision(source:ArtifactSource,note:Pick<NoteSource,'id'|'version'|'markdown'>|null|undefined):Exclude<SourceRevisionStatus,'error'> {
  if(!note||note.id!==source.noteId)return 'missing';
  return note.version===source.version&&note.markdown.replace(/\r\n?/g,'\n').includes(source.text.replace(/\r\n?/g,'\n'))?'current':'changed';
}

export async function loadSourceRevisions(source:ArtifactSource,getWorkspace:(id:string)=>Promise<Pick<WorkspaceDetail,'note'>>):Promise<Record<string,SourceRevisionState>> {
  const entries=await Promise.all(artifactSources(source).map(async snapshot=>{
    let state:SourceRevisionState;
    try{const workspace=await getWorkspace(snapshot.workspaceId);state={status:compareSourceRevision(snapshot,workspace.note),...(workspace.note?.id===snapshot.noteId?{currentVersion:workspace.note.version}:{})};}
    catch(error){state={status:error instanceof Error&&'code' in error&&error.code==='WORKSPACE_NOT_FOUND'?'missing':'error'};}
    return [sourceRevisionKey(snapshot),state] as const;
  }));
  return Object.fromEntries(entries);
}
