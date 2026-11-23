const EVENT='omnave:workspace-revisions-changed';
let channel:BroadcastChannel|undefined;
function workspaceChannel() {
  if(typeof window==='undefined')return;
  try{return channel??=new BroadcastChannel(EVENT);}catch{return undefined;}
}

/** Announce only a committed workspace change; no source text or account data crosses tabs. */
export function notifyWorkspaceChange():void {
  if(typeof window==='undefined')return;
  try{window.dispatchEvent(new Event(EVENT));workspaceChannel()?.postMessage(EVENT);}catch{/* A saved write remains successful when notifications are unavailable. */}
}

export function subscribeWorkspaceChanges(callback:()=>void):()=>void {
  if(typeof window==='undefined')return ()=>undefined;
  const localWindow=window,bc=workspaceChannel();
  const receive=(event:MessageEvent)=>{if(event.data===EVENT)callback();};
  localWindow.addEventListener(EVENT,callback);bc?.addEventListener('message',receive);
  return ()=>{localWindow.removeEventListener(EVENT,callback);bc?.removeEventListener('message',receive);};
}
