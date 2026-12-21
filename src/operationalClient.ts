import type { DrillItem, FilterState, MartResult } from './martQuery'
export type QueryRequest = { id:number; base:string; filters:FilterState; pageId:string; drillPath:DrillItem[] }
export type QueryReply = { id:number; result:MartResult }|{ id:number; error:string }

let worker:Worker|undefined, nextId=0
const pending=new Map<number,{resolve:(v:MartResult)=>void; reject:(e:Error)=>void; timer:ReturnType<typeof setTimeout>}>()

function reset(message:string) {
  worker?.terminate()
  worker=undefined
  for(const task of pending.values()){clearTimeout(task.timer);task.reject(new Error(message))}
  pending.clear()
}
function openWorker(){
  if(worker) return worker
  const fresh=new Worker(new URL('./operational.worker.ts',import.meta.url),{type:'module',name:'clearline-operations'})
  fresh.onerror=()=>{if(worker===fresh)reset('Operational worker unavailable')}
  fresh.onmessageerror=()=>{if(worker===fresh)reset('Invalid worker message')}
  fresh.onmessage=({data}:{data:QueryReply})=>{
    const task=pending.get(data.id)
    if(!task)return
    if('error' in data){reset(data.error);return}
    clearTimeout(task.timer);pending.delete(data.id);task.resolve(data.result)
  }
  worker=fresh
  return fresh
}
export function queryOperational(filters:FilterState,pageId:string,drillPath:DrillItem[]=[]):Promise<MartResult>{
  return new Promise((resolve,reject)=>{
    const client=openWorker(), id=++nextId
    pending.set(id,{resolve,reject,timer:setTimeout(()=>reset('Operational query timed out'),60000)})
    const message:QueryRequest={id,base:new URL('data/',document.baseURI).href,filters,pageId,drillPath}
    try {client.postMessage(message)} catch {reset('Could not start operational query')}
  })
}
