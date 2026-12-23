import type { BreakdownRow,SeriesPoint } from './types'
// The published company × product mart uses 25 complaints. Larger choices
// are sensitivity checks over all matching pairs, not just the first table rows.
export const sampleThresholds = [25,50,100,250,1000] as const

export type FilterState={channel:string;device:string;country:string;period:'1'|'3'|'all'}
export type DrillItem={dimension:'product'|'company'|'state'|'issue'|'topic'|'company_response';value:string}
export type MartResult={current:Record<string,number>;previous:Record<string,number>;trend:SeriesPoint[];breakdown:BreakdownRow[];detail:Record<string,string|number>[];context:{topDriver:string;topShare:number;dimension:string;canDrill:boolean;comparisonAvailable:boolean;currentStart:string;currentEnd:string}}

export type MartTable = {get(i:number):unknown;toArray():Record<string,unknown>[]}
export type MartConnection = {query(sql:string):Promise<MartTable>}
const literal=(value:string)=>`'${value.replaceAll("'","''")}'`
const records=(table:{toArray:()=>Record<string,unknown>[]})=>table.toArray().map(row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,typeof v==='bigint'?Number(v):v]))) as Record<string,string|number>[]
// A worker connection serves one immutable, verified snapshot. Reopening it
// creates a new key; never reuse bounds across different databases. Keeping the
// in-flight read also avoids duplicate scans when several pages request it.
const snapshotWindows = new WeakMap<MartConnection,Promise<string>>()
function snapshotBounds(con:MartConnection):Promise<string>{
 const existing=snapshotWindows.get(con)
 if(existing) return existing
 const pending=con.query('select min(received_date) lo,max(received_date) hi from complaints').then(table=>{
   const row=table.get(0) as {lo:string|null;hi:string|null}
   const bound=(value:string|null)=>value===null?'NULL':literal(value)
   return `select ${bound(row.lo)} lo,${bound(row.hi)} hi`
 }).catch(error=>{snapshotWindows.delete(con);throw error})
 snapshotWindows.set(con,pending)
 return pending
}
export async function runMartQuery(con:MartConnection,filters:FilterState,pageId:string,drillPath:DrillItem[]=[]):Promise<MartResult>{
 const bounds=await snapshotBounds(con)
 const clauses=[filters.channel&&`product=${literal(filters.channel)}`,filters.device&&`company=${literal(filters.device)}`,filters.country&&`state=${literal(filters.country)}`,...drillPath.map(item=>`${item.dimension}=${literal(item.value)}`)].filter(Boolean),where=clauses.length?`where ${clauses.join(' and ')}`:'',days=filters.period==='all'?0:Number(filters.period),range=`with bounds as(${bounds}), ranges as(select ${days?`max(lo,date(hi,'-${days-1} days'))`:'lo'} current_start, hi current_end, ${days?`date(hi,'-${days*2-1} days')`:'NULL'} previous_start, ${days?`date(hi,'-${days} days')`:'NULL'} previous_end, ${days?`lo<=date(hi,'-${days*2-1} days')`:'0'} comparison_available from bounds), base as(select * from complaints ${where})`
 const responseCounts='count(*) filter(where timely in (0,1)) timely_known,count(*) filter(where timely is null or timely not in (0,1)) timely_unknown,count(*) filter(where timely=0) untimely,avg(case when timely in (0,1) then timely end) timely'
 const metricSelect:Record<string,string>={
  service:`count(*) complaints,${responseCounts},count(distinct company) companies,avg(has_narrative) narratives,count(*) filter(where monetary_relief=1) relief_count,avg(case when monetary_relief=1 then 1.0 else 0.0 end) relief`,
  issues:`count(*) complaints,count(distinct issue) issues,(select 1.0*max(c)/nullif((select count(*) from scoped),0) from (select count(*) c from scoped group by issue)) top_issue_share,avg(case when timely in (0,1) then timely end) timely`,
  response:`count(*) complaints,${responseCounts},count(*) filter(where monetary_relief=1) relief_count,avg(case when monetary_relief=1 then 1.0 else 0.0 end) relief,count(distinct company) companies,count(distinct company_response) responses`,
  narratives:`count(*) complaints,count(*) filter(where has_narrative=1) narrative_count,avg(has_narrative) narratives,count(distinct topic) filter(where has_narrative=1) topics,count(*) filter(where has_narrative=0) missing_narratives`,
  context:`count(*) complaints,count(distinct state) states,count(distinct product) products,count(distinct company) companies`,
  trust:`count(*) "rows",count(distinct product) products,count(distinct company) companies,count(distinct received_date) "days"`
 }
 const metrics=async(period:'current'|'previous')=>{const t=await con.query(`${range},scoped as(select b.* from base b,ranges where received_date between ${period}_start and ${period}_end) select ${metricSelect[pageId]??metricSelect.service} from scoped`),r=t.get(0) as Record<string,unknown>;return Object.fromEntries(Object.entries(r).filter(([,v])=>v!=null).map(([k,v])=>[k,Number(v)])) as Record<string,number>}
 const trendMetric:Record<string,string>={service:'count(*)',issues:'count(distinct issue)',response:'100*avg(case when timely in (0,1) then timely end)',narratives:'count(*) filter(where has_narrative=1)',context:'count(distinct state)',trust:'100*avg(case when key_complete=1 then 1 else 0 end)'}
 const boundsTable=await con.query(`${range} select current_start current_start,current_end current_end,comparison_available from ranges`),boundsRow=boundsTable.get(0) as Record<string,unknown>,comparisonAvailable=Boolean(boundsRow.comparison_available),current=await metrics('current'),previous=comparisonAvailable?await metrics('previous'):{},trendTable=await con.query(`${range} select received_date period_label,(${trendMetric[pageId]??trendMetric.service}) metric_value from base,ranges where received_date between current_start and current_end group by received_date order by received_date`),hierarchies:Record<string,Array<DrillItem['dimension']>>={service:['product','issue','company'],issues:['issue','product','company'],response:['company_response','company','product'],narratives:['topic','issue','product'],context:['state','product','company'],trust:['product','state','company']},hierarchy=hierarchies[pageId]??hierarchies.service,dimension=hierarchy[Math.min(drillPath.length,hierarchy.length-1)]
 const narrativeClause=pageId==='narratives'?' and has_narrative=1':''
 // Calculate concentration over every group BEFORE limiting the displayed rows.
 const breakdownTable=await con.query(`${range}, groups_in_scope as (
   select coalesce(${dimension},'Unknown') driver_name,
     count(*) filter(where received_date between current_start and current_end${narrativeClause}) driver_value,
     count(*) filter(where received_date between previous_start and previous_end${narrativeClause}) previous_value
   from base,ranges group by 1
 ), described as (
   select *,10000.0*sum(1.0*driver_value*driver_value)over()/
     nullif(1.0*sum(driver_value)over()*sum(driver_value)over(),0) scope_hhi
   from groups_in_scope
 ) select * from described where driver_value>0 or previous_value>0 order by driver_value desc,driver_name limit 12`)
 const firstBreakdown=breakdownTable.get(0) as Record<string,unknown>|undefined
 if(firstBreakdown?.scope_hhi!=null) current.group_hhi=Number(firstBreakdown.scope_hhi)
 if(pageId==='context'){
   const coverage=await con.query(`${range},pairs as (
      select company,product,count(*) n from base,ranges where received_date between current_start and current_end group by 1,2
   ) select count(*) company_product_pairs,${sampleThresholds.map(k=>
     `count(*) filter(where n>=${k}) sample_pairs_${k},coalesce(sum(n) filter(where n>=${k}),0) sample_rows_${k}`).join(',')} from pairs`)
   for(const [key,value] of Object.entries(coverage.get(0) as Record<string,unknown>)) current[key]=Number(value)
 }

 const detailSql:Record<string,string>={
  service:`select coalesce(${dimension},'Unknown') context,count(*) complaints,round(100*avg(case when timely in (0,1) then timely end),1) timely_pct,round(100*avg(has_narrative),1) narrative_pct,count(distinct company) companies from scoped group by 1 order by complaints desc,context limit 25`,
  issues:`select coalesce(${dimension},'Unknown') context,count(*) complaints,round(100.0*count(*)/sum(count(*)) over(),1) share_pct,round(100*avg(case when timely in (0,1) then timely end),1) timely_pct,count(distinct product) products from scoped group by 1 order by complaints desc,context limit 25`,
  response:`select coalesce(${dimension},'Unknown') context,count(*) complaints,round(100*avg(case when timely in (0,1) then timely end),1) timely_pct,round(100*avg(case when monetary_relief=1 then 1.0 else 0.0 end),1) relief_pct,count(distinct product) products from scoped group by 1 order by complaints desc,context limit 25`,
  narratives:`select coalesce(${dimension},'Unknown') context,count(*) filter(where has_narrative=1) narratives,round(100*avg(has_narrative),1) coverage_pct,count(distinct issue) issues,count(distinct product) products from scoped group by 1 order by narratives desc,context limit 25`,
  context:`select coalesce(${dimension},'Unknown') context,count(*) complaints,count(distinct company) companies,count(distinct product) products,round(100*avg(case when timely in (0,1) then timely end),1) timely_pct from scoped group by 1 order by complaints desc,context limit 25`
 }
 const detailTable=pageId==='trust'?await con.query(`${range},scoped as(select b.* from base b,ranges where received_date between current_start and current_end) select 'Unique complaint IDs' check_name,case when count(*) filter(where source_id_unique is not 1)=0 then 'Passed' else 'Failed' end status,count(*) observed from scoped union all select 'Critical fields complete',case when count(*) filter(where key_complete is not 1)=0 then 'Passed' else 'Review' end,(count(*) filter(where key_complete is not 1)) from scoped union all select 'Valid response flag',case when count(*) filter(where timely not in (0,1))=0 then 'Passed' else 'Failed' end,(count(*) filter(where timely not in (0,1))) from scoped union all select 'Timeliness availability',case when count(*) filter(where timely is null)>0 then 'Review' else 'Passed' end,count(*) filter(where timely is null) from scoped`) : await con.query(`${range},scoped as(select b.* from base b,ranges where received_date between current_start and current_end) ${detailSql[pageId]??detailSql.service}`)
 const trend=trendTable.toArray().filter(r=>r.metric_value!=null).map(r=>({label:String(r.period_label),value:Number(r.metric_value)})),breakdown=records(breakdownTable).map(r=>({name:String(r.driver_name??'Unknown'),value:Number(r.driver_value??0),previous:comparisonAvailable?Number(r.previous_value??0):undefined})),total=pageId==='trust'?(current.rows||0) :pageId==='narratives'?(current.narrative_count??0):(current.complaints??0)
 return{current,previous,trend,breakdown,detail:records(detailTable),context:{topDriver:breakdown[0]?.name??'N/A',topShare:total&&breakdown[0]?breakdown[0].value/total:0,dimension,canDrill:drillPath.length<hierarchy.length-1,comparisonAvailable,currentStart:String(boundsRow.current_start??''),currentEnd:String(boundsRow.current_end??'')}}
}
