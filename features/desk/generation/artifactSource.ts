import { isValidNoteId, LocalNoteError, MAX_TITLE_LENGTH } from '#note-model';

/** A saved source revision; the selected text travels with exported study material. */
export interface ArtifactSource {
  workspaceId: string;
  noteId: string;
  version: number;
  title: string;
  text: string;
  method: 'rules' | 'ai';
  evidence?: string[];
  additionalSources?: ArtifactSource[];
}

const invalid = () => new LocalNoteError('INVALID_ARTIFACT_SOURCE', 'The source snapshot is not valid.');
const space = (text: string) => text.replace(/\s+/g,' ').trim().toLowerCase();

function normalizeSingleSource(raw: unknown): ArtifactSource {
  const source = raw as ArtifactSource;
  if (!source || !isValidNoteId(source.workspaceId) || !isValidNoteId(source.noteId)
    || !Number.isSafeInteger(source.version) || source.version < 1
    || typeof source.title !== 'string' || source.title.length > MAX_TITLE_LENGTH
    || typeof source.text !== 'string' || source.text.length > 500000
    || !['rules', 'ai'].includes(source.method)) {
    throw invalid();
  }
  if(source.evidence!==undefined&&(!Array.isArray(source.evidence)||source.evidence.length>50||source.evidence.some(quote=>typeof quote!=='string'||quote.length>1500||!quote.trim()||!source.text.replace(/\s+/g,' ').toLowerCase().includes(quote.replace(/\s+/g,' ').trim().toLowerCase()))))throw new LocalNoteError('INVALID_ARTIFACT_SOURCE','The source quotes are not valid.');
  return { workspaceId: source.workspaceId, noteId: source.noteId, version: source.version, title: source.title, text: source.text, method: source.method, ...(source.evidence?{evidence:[...source.evidence]}:{}) };
}

export function normalizeArtifactSource(raw: unknown): ArtifactSource | undefined {
  if (raw === undefined || raw === null) return undefined;
  const primary = normalizeSingleSource(raw);
  const extra = (raw as ArtifactSource).additionalSources;
  if (extra === undefined) return primary;
  if (!Array.isArray(extra) || extra.length > 4 || extra.some(source=>source?.additionalSources!==undefined)) throw invalid();
  const additionalSources = extra.map(normalizeSingleSource);
  const all = [primary,...additionalSources];
  if (new Set(all.map(source=>source.workspaceId.toLowerCase())).size!==all.length || all.reduce((sum,source)=>sum+source.text.length,0)>500000) throw invalid();
  return additionalSources.length ? {...primary,additionalSources} : primary;
}

export function artifactSources(source: ArtifactSource): ArtifactSource[] {
  const {additionalSources,...primary}=source;
  return [primary,...(additionalSources??[])];
}

/** Includes replacement inputs without changing the original generation snapshot. */
export function recordedArtifactSources(record:{source?:ArtifactSource;cards?:Array<{source?:ArtifactSource}>;questions?:Array<{source?:ArtifactSource}>;passages?:Array<{source:ArtifactSource}>}):ArtifactSource[] {
  return [record,...(record.cards??[]),...(record.questions??[]),...(record.passages??[])].flatMap(item=>item.source?artifactSources(item.source):[]);
}

/** Provider text keeps explicit boundaries; the single-source format is unchanged. */
export function sourceText(source: ArtifactSource): string {
  const all=artifactSources(source);
  return all.length===1 ? source.text : all.map((item,index)=>`[Source ${index+1}: ${item.title}; revision ${item.version}]\n${item.text}`).join('\n\n');
}

export function withSourceEvidence(source: ArtifactSource, quotes: string[]): ArtifactSource {
  const [primary,...additionalSources]=artifactSources(source).map(item=>({...item,evidence:quotes.filter(quote=>space(item.text).includes(space(quote)))}));
  return normalizeArtifactSource({...primary,...(additionalSources.length?{additionalSources}:{})})!;
}

/** Creation records for regenerated passages; manual edits do not claim fresh support. */
export function normalizePassages(raw:unknown):Array<{text:string;source:ArtifactSource}>|undefined {
  if(raw===undefined)return;
  if(!Array.isArray(raw)||raw.length>50)throw invalid();
  const result=raw.map(item=>{
    if(!item||typeof item.text!=='string'||!item.text.trim()||item.text.length>20000)throw invalid();
    const source=normalizeArtifactSource(item.source);if(!source)throw invalid();
    return {text:item.text as string,source};
  });
  if(result.reduce((total,item)=>total+item.text.length+artifactSources(item.source).reduce((sum,s)=>sum+s.text.length,0),0)>500000)throw invalid();
  return result;
}
