import { read, transaction } from '#local-db';
import { applyVersionedSave } from '#study-model';
import { isValidNoteId, LocalNoteError } from '#note-model';
import { normalizeRegenerationPlan, parseRegenerationReply, applyRegeneration, type RegenerationDraft, type RegenerationReply, type RegenerationTarget } from '#regeneration';

export interface RegenerationStorage {
  list(workspaceId:string):Promise<RegenerationDraft[]>;
  receive(draft:RegenerationDraft):Promise<RegenerationDraft>;
  saveEdits(id:string,reply:RegenerationReply,expectedVersion:number):Promise<RegenerationDraft>;
  apply(id:string,expectedVersion:number):Promise<void>;
  discard(id:string):Promise<void>;
}
type Stored=RegenerationDraft&{libraryId:string;workspaceId:string};
const missing=()=>new LocalNoteError('REGENERATION_NOT_FOUND','This replacement draft is no longer on this device.',404);
const plain=({libraryId:_scope,workspaceId:_workspace,...draft}:Stored)=>{void _scope;void _workspace;return draft;};
export function normalizeReceivedRegeneration(raw:RegenerationDraft):RegenerationDraft {
  if(!isValidNoteId(raw?.id))throw new LocalNoteError('INVALID_REGENERATION','The replacement draft ID is invalid.');
  const plan=normalizeRegenerationPlan(raw.plan),reply=parseRegenerationReply(raw.reply,plan);
  const now=new Date().toISOString();
  return {id:raw.id,plan,reply,version:1,createdAt:now,updatedAt:now};
}
export function createLocalRegeneration(libraryId:string):RegenerationStorage {
  return {
    list(workspaceId){return transaction(['regenerationDrafts'],'readonly',(tx,result,abort)=>{
      read(tx.objectStore('regenerationDrafts').index('workspace').getAll([libraryId,workspaceId]),(rows:Stored[])=>result(rows.filter(row=>!row.appliedAt).map(plain).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))),abort);
    });},
    receive(raw){
      const draft=normalizeReceivedRegeneration(raw);
      return transaction(['regenerationDrafts'],'readwrite',(tx,result,abort)=>{
        const store=tx.objectStore('regenerationDrafts');
        read(store.get([libraryId,draft.id]),(existing:Stored|undefined)=>{
          if(existing){result(plain(existing));return;}
          store.add({...draft,libraryId,workspaceId:draft.plan.workspaceId});result(draft);
        },abort);
      });
    },
    saveEdits(id,reply,expectedVersion){return transaction(['regenerationDrafts'],'readwrite',(tx,result,abort)=>{
      const store=tx.objectStore('regenerationDrafts');
      read(store.get([libraryId,id]),(current:Stored|undefined)=>{
        if(!current)throw missing();if(current.appliedAt)throw new LocalNoteError('REGENERATION_APPLIED','This draft has already been applied.',409);
        const next=applyVersionedSave(current,expectedVersion,{reply:parseRegenerationReply(reply,current.plan,true)},new Date().toISOString());
        store.put(next);result(plain(next));
      },abort);
    });},
    apply(id,expectedVersion){return transaction(['regenerationDrafts','workspaces','flashcardSets','quizzes','summaries'],'readwrite',(tx,result,abort)=>{
      const drafts=tx.objectStore('regenerationDrafts'),workspaces=tx.objectStore('workspaces');
      read(drafts.get([libraryId,id]),(draft:Stored|undefined)=>{
        if(!draft)throw missing();if(draft.appliedAt){result(undefined);return;}
        if(draft.version!==expectedVersion)throw new LocalNoteError('SOURCE_VERSION_CONFLICT','This draft changed in another tab. Reopen it before applying.',409);
        const {plan}=draft,store=tx.objectStore(plan.kind==='flashcards'?'flashcardSets':plan.kind==='quiz'?'quizzes':'summaries');
        read(store.get([libraryId,plan.targetId]),(current:RegenerationTarget['data']|undefined)=>{
          if(!current)throw new LocalNoteError('REGENERATION_TARGET_MISSING','The original material is no longer on this device. Your draft is kept.',404);
          const now=new Date().toISOString(),next=applyRegeneration({kind:plan.kind,data:current} as RegenerationTarget,plan,draft.reply,now);
          read(workspaces.get([libraryId,plan.workspaceId]),(workspace:Record<string,unknown>|undefined)=>{
            if(!workspace)throw new LocalNoteError('WORKSPACE_NOT_FOUND','The original workspace is no longer on this device.',404);
            store.put({...next,libraryId});workspaces.put({...workspace,updatedAt:now});
            drafts.put({...draft,version:draft.version+1,updatedAt:now,appliedAt:now});result(undefined);
          },abort);
        },abort);
      },abort);
    });},
    discard(id){return transaction(['regenerationDrafts'],'readwrite',(tx,result)=>{tx.objectStore('regenerationDrafts').delete([libraryId,id]);result(undefined);});},
  };
}
