// Observation only: run the same analytics module as the production SQLite worker.
import {DatabaseSync} from 'node:sqlite'
import {pathToFileURL} from 'node:url'
const [modulePath,dbPath,scopes]=process.argv.slice(2)
const {runMartQuery}=await import(pathToFileURL(modulePath))
const db = new DatabaseSync(dbPath,{readOnly:true})
const con={async query(sql){const rows=db.prepare(sql).all();return {get:i=>rows[i],toArray:()=>rows}}}
try{
 const results=[]
 for(const [period,product,company,state] of JSON.parse(scopes)){
  const f={period,channel:product,device:company,country:state}
  const a=await runMartQuery(con,f,'service')
  const b=await runMartQuery(con,f,'context')
  results.push({now:a.current,prior:a.previous,ctx:b.current,canCompare:a.context.comparisonAvailable})
 }
 console.log(JSON.stringify(results))
}finally{db.close()}
