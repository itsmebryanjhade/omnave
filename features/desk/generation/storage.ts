import { read, transaction } from '#local-db';
import { isValidNoteId, LocalNoteError } from '#note-model';
import { recordedArtifactSources, sourceText, normalizeArtifactSource, withSourceEvidence } from '#artifact-source';
import { planStudyGeneration, parseStudyReply, normalizeReviewedReply, type StudyDraft, type StudyReply } from '#study-generation';
import { applyVersionedSave } from '#study-model';
import type { WorkspaceDetail, ManualSummary } from '../types';
import type { SavedManualQuiz } from '../quizzes/model';

export interface StudyDraftStorage {
  related(workspaceId: string, noteId: string): Promise<RelatedStudyArtifact[]>;
  receive(draft: StudyDraft): Promise<StudyDraft>;
  list(workspaceId: string): Promise<StudyDraft[]>;
  saveEdits(id: string, reply: StudyReply, expectedVersion: number): Promise<StudyDraft>;
  accept(id: string, expectedVersion: number): Promise<string>;
  discard(id: string): Promise<void>;
}
type Stored = StudyDraft & { libraryId: string; workspaceId: string };
export interface RelatedStudyArtifact { workspaceId:string; title:string; kind:'quiz'|'summary'|'flashcards'; source:NonNullable<ManualSummary['source']> }
const missing = () => new LocalNoteError('STUDY_DRAFT_NOT_FOUND','This draft is no longer on this device.',404);
const plain = ({libraryId:_scope,workspaceId:_workspace,...draft}:Stored):StudyDraft => {void _scope;void _workspace;return draft;};

export function buildAcceptedStudy(draft: StudyDraft, newId: () => string, now: string): { workspace: WorkspaceDetail; quiz?: SavedManualQuiz; summary?: ManualSummary } {
  const source = normalizeArtifactSource(draft.plan.source)!;
  const reply = normalizeReviewedReply(draft.reply,draft.plan);
  const workspace: WorkspaceDetail = { id:draft.id,title:reply.title,updatedAt:now,lastOpenedTab:draft.plan.kind,sourceType:null,note:null };
  if ('questions' in reply) return {workspace,quiz:{id:newId(),workspaceId:workspace.id,title:reply.title,questions:reply.questions,version:1,updatedAt:now,source}};
  const noteId = newId();
  workspace.sourceType = 'note';
  workspace.note = {id:noteId,workspaceId:workspace.id,title:reply.title,markdown:sourceText(source),version:1,updatedAt:now};
  return {workspace,summary:{id:newId(),workspaceId:workspace.id,title:reply.title,markdown:reply.markdown,version:1,updatedAt:now,sourceNoteId:noteId,sourceNoteVersion:1,source}};
}

export function createStudyDraftStorage(libraryId: string): StudyDraftStorage {
  return {
    related(workspaceId,noteId) {
      return transaction(['flashcardSets','quizzes','summaries'],'readonly',(tx,result,abort)=>{
        const all:RelatedStudyArtifact[]=[];
        let left=3;
        for(const [name,kind] of [['flashcardSets','flashcards'],['quizzes','quiz'],['summaries','summary']] as const){
          read(tx.objectStore(name).index('library').getAll(libraryId),(rows:Array<{workspaceId:string;title:string}&Parameters<typeof recordedArtifactSources>[0]>)=>{
            for(const row of rows){const source=recordedArtifactSources(row).find(item=>item.workspaceId===workspaceId&&item.noteId===noteId);if(source)all.push({workspaceId:row.workspaceId,title:row.title,kind,source});}
            if(--left===0)result(all);
          },abort);
        }
      });
    },
    receive(raw) {
      if (!isValidNoteId(raw?.id)) throw new LocalNoteError('INVALID_STUDY_DRAFT','The draft ID is not valid.');
      const plan = planStudyGeneration(raw.plan);
      const reply = parseStudyReply(raw.reply,plan);
      plan.source=withSourceEvidence(plan.source,'questions' in reply?reply.questions.flatMap(q=>q.evidence?[q.evidence]:[]):reply.evidence);
      const now = new Date().toISOString();
      const draft:StudyDraft = {id:raw.id,plan,reply,createdAt:now,updatedAt:now,version:1};
      return transaction(['studyDrafts'],'readwrite',(tx,result,abort)=>{
        const store=tx.objectStore('studyDrafts');
        read(store.get([libraryId,draft.id]),(existing:Stored|undefined)=>{
          if(existing){result(plain(existing));return;}
          store.add({...draft,libraryId,workspaceId:plan.workspaceId});result(draft);
        },abort);
      });
    },
    list(workspaceId) {
      return transaction(['studyDrafts'],'readonly',(tx,result,abort)=>{
        read(tx.objectStore('studyDrafts').index('workspace').getAll([libraryId,workspaceId]),(rows:Stored[])=>result(rows.map(plain).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))),abort);
      });
    },
    saveEdits(id,reply,expectedVersion) {
      return transaction(['studyDrafts'],'readwrite',(tx,result,abort)=>{
        const store=tx.objectStore('studyDrafts');
        read(store.get([libraryId,id]),(current:Stored|undefined)=>{
          if(!current)throw missing();
          const next=applyVersionedSave(current,expectedVersion,{reply:normalizeReviewedReply(reply,current.plan)},new Date().toISOString());
          store.put(next);result(plain(next));
        },abort);
      });
    },
    accept(id,expectedVersion) {
      return transaction(['studyDrafts','workspaces','quizzes','summaries'],'readwrite',(tx,result,abort)=>{
        const workspaces=tx.objectStore('workspaces');
        read(workspaces.get([libraryId,id]),(existing:(WorkspaceDetail&{generationJobId?:string})|undefined)=>{
          if(existing){if(existing.generationJobId===id){result(id);return;}throw new LocalNoteError('LOCAL_CONFLICT','A different workspace already uses this ID.',409);}
          const drafts=tx.objectStore('studyDrafts');
          read(drafts.get([libraryId,id]),(stored:Stored|undefined)=>{
            if(!stored)throw missing();
            if(stored.version!==expectedVersion)throw new LocalNoteError('SOURCE_VERSION_CONFLICT','This draft changed in another tab. Reload it before accepting.',409);
            const built=buildAcceptedStudy(plain(stored),()=>crypto.randomUUID(),new Date().toISOString());
            workspaces.add({...built.workspace,libraryId,generationJobId:id});
            if(built.quiz)tx.objectStore('quizzes').add({...built.quiz,libraryId});
            if(built.summary)tx.objectStore('summaries').add({...built.summary,libraryId});
            drafts.delete([libraryId,id]);result(id);
          },abort);
        },abort);
      });
    },
    discard(id) {return transaction(['studyDrafts'],'readwrite',(tx,result)=>{tx.objectStore('studyDrafts').delete([libraryId,id]);result(undefined);});},
  };
}
