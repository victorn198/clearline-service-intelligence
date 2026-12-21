import initSqlJs from 'sql.js/dist/sql-wasm-browser.js'
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url'
import {runMartQuery,type MartConnection} from './martQuery'
import type {QueryRequest,QueryReply} from './operationalClient'
import {readIndex,verifiedBytes} from './integrity'

let connection:Promise<MartConnection>|undefined
async function open(base:string):Promise<MartConnection>{
  const index=await readIndex(base)
  const [sql,packed]=await Promise.all([
    initSqlJs({locateFile:()=>new URL(wasmUrl,self.location.href).href}),
    verifiedBytes(new URL(index.file,base),index.sha256)
  ])
  // The .bin payload is application-level gzip, not implicit HTTP Content-Encoding.
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const db=new sql.Database(new Uint8Array(await new Response(stream).arrayBuffer()))
  db.run('PRAGMA temp_store=MEMORY');db.run('PRAGMA query_only=ON')
  return {async query(statement){
    const result=db.exec(statement)[0]
    const rows=(result?.values??[]).map(values=>Object.fromEntries(result.columns.map((name,i)=>[name,values[i]])))
    return {get:(i:number)=>rows[i],toArray:()=>rows}
  }}
}
self.onmessage=async({data}:{data:QueryRequest})=>{
  try{
    connection??=open(data.base)
    const result=await runMartQuery(await connection,data.filters,data.pageId,data.drillPath)
    self.postMessage({id:data.id,result} satisfies QueryReply)
  } catch {self.postMessage({id:data.id,error:'Operational query unavailable'} satisfies QueryReply)}
}
