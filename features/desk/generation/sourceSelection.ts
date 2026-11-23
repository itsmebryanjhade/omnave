import { artifactSources, normalizeArtifactSource, sourceText, type ArtifactSource } from '#artifact-source';
import { CloudDraftError } from '#cloud-draft-rules';

export interface GenerationSourceSelection { workspaceId: string; text: string }
const invalid = (message: string) => new CloudDraftError('SOURCE_SELECTION_INVALID',message);

export function selectGenerationSources(available: ArtifactSource[], selected: GenerationSourceSelection[]): ArtifactSource {
  if (!Array.isArray(selected) || selected.length<1 || selected.length>5 || new Set(selected.map(source=>source?.workspaceId?.toLowerCase())).size!==selected.length) throw invalid('Choose one to five different saved sources.');
  const chosen=selected.map(selection=>{
    const source=available.find(item=>item.workspaceId===selection?.workspaceId);
    if (!source || typeof selection.text!=='string') throw invalid('Choose an available saved source.');
    const text=selection.text.replace(/\r\n?/g,'\n').trim();
    if (!text || !source.text.replace(/\r\n?/g,'\n').includes(text)) throw invalid(`Choose a continuous excerpt from ${source.title}.`);
    return {...source,text,method:'ai' as const,evidence:undefined,additionalSources:undefined};
  });
  const [primary,...additionalSources]=chosen;
  const bundle=normalizeArtifactSource({...primary,...(additionalSources.length?{additionalSources}:{})})!;
  if (artifactSources(bundle).reduce((sum,source)=>sum+source.text.length,0)<80 || sourceText(bundle).length>12000) throw invalid('Select at least 80 characters of source text and keep the combined selection within 12,000 characters, including source labels. Nothing is cut automatically.');
  return bundle;
}
