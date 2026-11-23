import { CloudDraftError } from '#cloud-draft-rules';

/** Bound the streamed body too: callers need no Content-Length header to reach this endpoint. */
export async function readDraftBody(request:Request):Promise<unknown> {
  const max=180000;
  const large=()=>new CloudDraftError('CLOUD_DRAFT_REQUEST_TOO_LARGE','Select less source text.',413);
  if(Number(request.headers.get('content-length'))>max)throw large();
  const reader=request.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder();let size=0;let text='';
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw large();}text+=decoder.decode(value,{stream:true});}
    text+=decoder.decode();
  }finally{reader.releaseLock();}
  try{return JSON.parse(text);}catch{return null;}
}
