import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Activity, ChevronDown, ChevronRight, ChevronUp, CircleGauge, Download, ExternalLink, FlaskConical, Languages, MapPinned, MessageSquareText, Radar, RotateCcw, Route, Search, ShieldCheck, TimerReset } from 'lucide-react'
import { BarChart, DataGrid, DecisionNote, MetricCard, TrendChart } from './components'
import { CalculationNotes } from './CalculationNotes'
import { ui } from './i18n'
import { evidenceCsv } from './operationalCsv'
import { MartVerifier } from './MartVerifier'
import { queryMart, type DrillItem, type MartResult } from './queryMart'
import { PageInsight } from './innovation'
import type { DashboardData, Lang } from './types'

const SemanticLab = lazy(() => import('./SemanticLab'))
const langFromURL = (): Lang | null => {
  const lang = new URLSearchParams(window.location.search).get('lang')
  return lang === 'pt' || lang === 'en' ? lang : null
}
const pageFromURL = () => {
  const view = new URLSearchParams(window.location.search).get('view')
  return view && ['service','issues','response','narratives','context','trust','semantic'].includes(view) ? view : 'service'
}

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [lang, setLang] = useState<Lang>(() => langFromURL() ?? (localStorage.getItem('clearline-lang') === 'pt' ? 'pt' : 'en'))
  const [pageId, setPageId] = useState(pageFromURL)
  const [filters, setFilters] = useState({ channel: '', device: '', country: '', period:'3' as '1'|'3'|'all' })
  const [mart, setMart] = useState<MartResult | null>(null)
  const [queryState,setQueryState]=useState<'loading'|'ready'|'error'>('loading')
  const [drillPath,setDrillPath]=useState<DrillItem[]>([])
  const [navSearch,setNavSearch]=useState('')
  const [manifestAttempt,setManifestAttempt]=useState(0)
  const [manifestError,setManifestError]=useState(false)
  const [queryAttempt,setQueryAttempt]=useState(0)
  const drillHeading=useRef<HTMLSpanElement>(null),returnToDrill=useRef(false)
  const t = ui[lang]
  useEffect(()=>{
    const c=new AbortController()
    setManifestError(false)
    fetch('./data/dashboard.json',{signal:c.signal})
      .then(r=>{if(!r.ok)throw Error('Dashboard unavailable');return r.json()})
      .then(d=>{if(!d?.pages?.length || !d.filters || !d.meta)throw Error('Invalid dashboard');if(!c.signal.aborted)setData(d)})
      .catch(()=>{if(!c.signal.aborted)setManifestError(true)})
    return ()=>c.abort()
  },[manifestAttempt])
  useEffect(() => { localStorage.setItem('clearline-lang', lang); document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en' }, [lang])
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'auto' }) }, [pageId])
  useEffect(() => { const onPopState=()=>{setPageId(pageFromURL());setDrillPath([]);const urlLang=langFromURL();if(urlLang)setLang(urlLang)};window.addEventListener('popstate',onPopState);return()=>window.removeEventListener('popstate',onPopState) }, [])
  useEffect(()=>{if(!data||pageId==='semantic')return;let active=true;setMart(null);setQueryState('loading');queryMart(filters,pageId,drillPath).then(result=>{if(active){setMart(result);setQueryState('ready')}}).catch(error=>{console.error(error);if(active)setQueryState('error')});return()=>{active=false}},[filters.channel,filters.device,filters.country,filters.period,pageId,drillPath,data,queryAttempt])
  useEffect(()=>{if(queryState==='ready'&&returnToDrill.current&&drillHeading.current){returnToDrill.current=false;drillHeading.current.focus()}},[mart,queryState])
  if (!data) return <main className="loading">{manifestError
    ? <div className="query-error" role="alert">{t.manifestError} <button onClick={()=>setManifestAttempt(n=>n+1)}>{t.retry}</button></div>
    : <span role="status"><Activity className="spin" aria-hidden="true"/> {t.loading}</span>}</main>
  const page = data.pages.find(p => p.id === pageId) ?? data.pages[0]
  const emptyScope=mart!==null && (page.id==='trust'?mart.current.rows:mart.current.complaints)===0
  const descriptive=new Set(['complaints','issues','top_issue_share','narrative_count','narratives','missing_narratives'])
  const metrics = mart&&!emptyScope ? page.metrics.map(metric => ({...metric,improvement:descriptive.has(metric.id)?'neutral' as const:metric.improvement,value:mart.current[metric.id],previous:mart.context.comparisonAvailable?mart.previous[metric.id]:NaN})) : []
  const trend = mart?.trend ?? []
  const breakdown=mart?.breakdown??[],detail=mart?.detail??[]
  const formatRate=(v:number|undefined,locale:string)=>Number.isFinite(v)?new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1}).format(v!):'—'
  const findingByPage:Record<string,{en:string;pt:string}> = mart ? {
    service:{en:`${mart.context.topDriver} represents ${(mart.context.topShare*100).toFixed(1)}% of scoped intake; ${(Number.isFinite(mart.current.untimely)?Math.round(mart.current.untimely).toLocaleString('en-US'):'—')} responses are outside the timely flag.`,pt:`${mart.context.topDriver} representa ${(mart.context.topShare*100).toFixed(1)}% da entrada; ${(Number.isFinite(mart.current.untimely)?Math.round(mart.current.untimely).toLocaleString('pt-BR'):'—')} respostas estão fora do prazo.`},
    issues:{en:`${mart.context.topDriver} is the leading issue group at ${(mart.context.topShare*100).toFixed(1)}% of scoped issue volume.`,pt:`${mart.context.topDriver} lidera os problemas com ${(mart.context.topShare*100).toFixed(1)}% do volume do recorte.`},
    response:{en:`${mart.context.topDriver} is the leading response outcome; scoped timeliness is ${formatRate(mart.current.timely,'en-US')}.`,pt:`${mart.context.topDriver} é o principal resultado de resposta; o prazo no recorte é ${formatRate(mart.current.timely,'pt-BR')}.`},
    narratives:{en:`${mart.context.topDriver} leads the explainable topic mix; narrative coverage is ${formatRate(mart.current.narratives,'en-US')}.`,pt:`${mart.context.topDriver} lidera o mix de tópicos; a cobertura de relatos é ${formatRate(mart.current.narratives,'pt-BR')}.`},
    context:{en:`${mart.context.topDriver} leads the geographic scope, across ${Math.round(mart.current.states??0)} represented jurisdictions.`,pt:`${mart.context.topDriver} lidera o recorte geográfico, em ${Math.round(mart.current.states??0)} jurisdições representadas.`},
    trust:{en:`${Math.round(mart.current.rows??0).toLocaleString()} rows cover ${Math.round(mart.current.days??0)} source days in the selected scope.`,pt:`${Math.round(mart.current.rows??0).toLocaleString('pt-BR')} linhas cobrem ${Math.round(mart.current.days??0)} dias da fonte no recorte.`}
  } : {}
  const finding=mart?(findingByPage[page.id]?.[lang]??page.finding[lang]):page.finding[lang]
  const actionByPage:Record<string,{en:string;pt:string}>={
    service:{en:'Review recent intake changes together with timeliness and product context; do not interpret raw volume as quality.',pt:'Revise mudanças recentes nas entradas junto com prazo e contexto de produto; não interprete volume bruto como qualidade.'},
    issues:{en:'Assign the leading issue changes for review and verify persistence before escalating root-cause work.',pt:'Atribua as principais mudanças para revisão e confirme persistência antes de escalar causa raiz.'},
    response:{en:'Prioritize untimely exceptions and compare companies only within the same product, period and sample threshold.',pt:'Priorize exceções fora do prazo e compare empresas apenas no mesmo produto, período e corte de amostra.'},
    narratives:{en:'Expand narrative review where coverage is low, then validate topics against source text before action.',pt:'Amplie a revisão onde a cobertura é baixa e valide os tópicos contra o texto antes de agir.'},
    context:{en:'Use like-for-like product and period filters; obtain an external customer denominator before calculating rates.',pt:'Use filtros equivalentes de produto e período; obtenha denominador externo antes de calcular taxas.'},
    trust:{en:'Block interpretation when a critical check fails and keep source limitations visible in every decision.',pt:'Bloqueie a interpretação quando um teste crítico falhar e mantenha as limitações visíveis.'}
  }
  const action=actionByPage[page.id]?.[lang]??page.action[lang]
  const changeLanguage=()=>{const next=lang==='en'?'pt':'en';const url=new URL(window.location.href);url.searchParams.set('lang',next);window.history.replaceState({},'',url);setLang(next)}
  const comparisonAvailable=mart?.context.comparisonAvailable??false
  const comparisonLabel=comparisonAvailable?(lang==='pt'?`vs. ${filters.period} dias anteriores`:`vs. previous ${filters.period} days`):(lang==='pt'?'sem janela anterior':'no prior window')
  const periodOptions = [
    ['1', lang === 'pt' ? '1 dia' : '1 day'],
    ['3', lang === 'pt' ? '3 dias' : '3 days'],
    ['all', lang === 'pt' ? 'Histórico' : 'History']
  ] as const
  const trendDirection:Record<string,'up'|'down'|'neutral'>={service:'neutral',issues:'neutral',response:'up',narratives:'neutral',context:'neutral',trust:'up'}
  const breakdownDirection:Record<string,'up'|'down'|'neutral'>={service:'neutral',issues:'neutral',response:'neutral',narratives:'neutral',context:'neutral',trust:'neutral'}
  const select = (label: string, key: keyof typeof filters, values: string[]) => <label className="filter"><span>{label}</span><div><select disabled={queryState==='loading'} value={filters[key]} onChange={e => {setDrillPath([]);setFilters(v => ({ ...v, [key]: e.target.value }))}}><option value="">{t.all}</option>{values.map(v => <option key={v}>{v}</option>)}</select><ChevronDown size={15} /></div></label>
  const changePage=(id:string)=>{setNavSearch('');returnToDrill.current=false;if(id!==pageId){const url=new URL(window.location.href);url.searchParams.set('view',id);window.history.pushState({},'',url)}setPageId(id);setDrillPath([])}
  const goToDrill=(path:DrillItem[])=>{returnToDrill.current=true;setDrillPath(path)}
  const drill=(name:string)=>{if(mart?.context.canDrill)goToDrill([...drillPath,{dimension:mart.context.dimension as DrillItem['dimension'],value:name}])}
  const dimensions=lang==='pt'?{product:'Produto',issue:'Problema',company:'Empresa',state:'Estado',topic:'Tema',company_response:'Resposta da empresa'}:{product:'Product',issue:'Issue',company:'Company',state:'State',topic:'Topic',company_response:'Company response'}
  const pageIcons=[CircleGauge,Radar,TimerReset,MessageSquareText,MapPinned,ShieldCheck]
  const fold=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
  const navigation=[...data.pages.map((p,i)=>({id:p.id,title:p.title,Icon:pageIcons[i],index:`0${i+1}`})),{id:'semantic',title:{en:'Semantic Laboratory',pt:'Laboratório Semântico'},Icon:FlaskConical,index:undefined}]
    .filter(p=>[p.title.en,p.title.pt].some(name=>fold(name).includes(fold(navSearch))))
  const exportEvidence=()=>{const rows=detail.length?detail:[];if(!rows.length)return;const csv=evidenceCsv(rows);const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=`clearline-${page.id}.csv`;link.click();URL.revokeObjectURL(url)}
  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#top"><span className="brand-mark"><Route /></span><span><b>Clearline</b><small>Evidence operations</small></span></a><label className="sidebar-search"><Search size={15}/><input type="search" value={navSearch} aria-controls="dashboard-sections" aria-label={t.searchNav} placeholder={t.searchNav} onChange={e=>setNavSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setNavSearch('');if(e.key==='Enter'&&navigation.length===1)changePage(navigation[0].id)}}/></label><nav id="dashboard-sections" aria-label={t.sections}>{navigation.map(({id,title,Icon,index})=><button key={id} data-index={index} aria-current={id===pageId?'page':undefined} className={id===pageId?'active':''} onClick={()=>changePage(id)}><Icon size={17}/><span>{title[lang]}</span><ChevronRight size={14}/></button>)}{!navigation.length&&<span className="nav-empty" role="status">{t.noResults} <button className="clear-filter" onClick={()=>setNavSearch('')}>{lang==='pt'?'Limpar':'Clear'}</button></span>}</nav><div className="sidebar-foot"><span>{lang==='pt'?'Fonte pública verificável':'Verifiable public source'}</span><b>CFPB · CC0</b><a href="mailto:victorn198@outlook.com">{t.contact}<ExternalLink size={13}/></a></div></header>
    <main id="top">
      <section className="workspace-bar"><div className="breadcrumb"><span>Dashboard</span><ChevronRight size={15}/><b>{pageId==='semantic'?(lang==='pt'?'Laboratório Semântico':'Semantic Laboratory'):page.title[lang]}</b></div><div>{pageId!=='semantic'&&<button className="export-view" disabled={queryState!=='ready'||!detail.length||emptyScope} onClick={exportEvidence}><Download size={16}/>{lang==='pt'?'Exportar evidências':'Export evidence'}</button>}<button className="language" onClick={changeLanguage}><Languages size={17} />{lang === 'en' ? 'PT' : 'EN'}</button></div></section>
      {pageId==='semantic'?<Suspense fallback={<div className="loading" role="status">{t.loading}</div>}><SemanticLab lang={lang}/></Suspense>:<>
      <section className="report-summary"><div className="report-summary-head"><div><span>{page.eyebrow[lang]}</span><h1>{page.title[lang]}</h1><p>{page.question[lang]}</p></div><div className="report-meta"><span>{t.source}</span><b>{data.meta.source}</b><small>{data.meta.period}</small></div></div><section className="filterbar"><div className="filter-heading"><span>{t.filters}</span><small>{data.meta.rows.toLocaleString(lang==='pt'?'pt-BR':'en-US')} {t.rows}</small></div><div className="period-control"><span>{lang==='pt'?'Período':'Period'}</span><div className="period-options">{periodOptions.map(([value,label])=><button key={value} aria-pressed={filters.period===value} className={filters.period===value?'active':''} disabled={queryState==='loading'} onClick={()=>{setDrillPath([]);setFilters(v=>({...v,period:value}))}}>{label}</button>)}</div></div><div className="comparison-contract"><span>{lang==='pt'?'Comparar com':'Compare with'}</span><b>{filters.period==='all'?(lang==='pt'?'Sem baseline':'No baseline'):(lang==='pt'?'Período anterior equivalente':'Previous equivalent period')}</b></div>{select(t.channel, 'channel', data.filters.channels)}{select(t.device, 'device', data.filters.devices)}{select(t.country, 'country', data.filters.countries)}<button className="reset" onClick={() => {setDrillPath([]);setFilters({ channel: '', device: '', country: '',period:'3' })}}><RotateCcw size={15} />{t.reset}</button></section>{queryState==='ready'&&mart&&<p className="scope-caption"><b>{mart.context.currentStart} — {mart.context.currentEnd}</b> · {comparisonAvailable ? `${lang==='pt'?'comparado com':'compared with'} ${filters.period} ${lang==='pt'?'dias anteriores':'prior days'}` : (lang==='pt'?'histórico completo, sem baseline':'complete history, no baseline')}</p>}<section className="metrics">{metrics.map(metric => <MetricCard key={metric.id} metric={metric} lang={lang} prior={comparisonLabel} comparisonAvailable={comparisonAvailable} />)}</section></section>
      {queryState==='loading'&&<div className="loading" role="status">{lang==='pt'?'Calculando o recorte selecionado...':'Calculating selected scope...'}</div>}
      {queryState==='error'&&<div className="query-error" role="alert">{lang==='pt'?'Não foi possível recalcular o recorte.':'The selected scope could not be recalculated.'} <button onClick={()=>setQueryAttempt(n=>n+1)}>{t.retry}</button></div>}
      {queryState==='ready'&&mart&&<CalculationNotes lang={lang} mart={mart}/>}
      {queryState==='ready'&&emptyScope&&<p className="empty-evidence" role="status">{t.emptyScope}</p>}
      {queryState==='ready'&&mart&&!emptyScope&&<>
      <section className="decision-strip executive-decision"><DecisionNote title={t.finding}>{finding}</DecisionNote><DecisionNote title={t.action} action>{action}</DecisionNote></section>
      <section className="situation-board"><article className="signal-stage"><div className="stage-head"><div><span>{lang==='pt'?'TENDÊNCIA DO RECORTE':'SCOPE TREND'}</span><h2>{page.trendTitle[lang]}</h2></div><small>{lang==='pt'?'Evidência observada, não previsão':'Observed evidence, not a forecast'}</small></div><TrendChart data={trend} lang={lang} direction={trendDirection[page.id]} valueFormat={page.id==='response'||page.id==='trust'?'percent':'number'} /></article></section>
      <section className="evidence-workbench"><article className="panel breakdown-panel"><div className="panel-title"><h2>{page.breakdownTitle[lang]}</h2><span>{mart.context.canDrill?t.drill:t.deepest}</span></div><div className="drillbar"><span ref={drillHeading} tabIndex={-1}>{lang==='pt'?'Caminho':'Path'}: {drillPath.map(item=><span key={`${item.dimension}-${item.value}`}>{item.value} / </span>)}<b>{dimensions[mart.context.dimension as keyof typeof dimensions]}</b></span><div><button disabled={!drillPath.length} onClick={()=>goToDrill(drillPath.slice(0,-1))}><ChevronUp/>{lang==='pt'?'Voltar nível':'Drill up'}</button><button disabled={!drillPath.length} onClick={()=>goToDrill([])}><RotateCcw/>{lang==='pt'?'Início':'Reset'}</button></div></div><BarChart data={breakdown} lang={lang} onSelect={mart.context.canDrill?drill:undefined} currentTotal={page.id==='narratives'?mart.current.narrative_count:page.id==='trust'?mart.current.rows:mart.current.complaints} priorTotal={page.id==='narratives'?mart.previous.narrative_count:page.id==='trust'?mart.previous.rows:mart.previous.complaints} direction={breakdownDirection[page.id]}/></article><section className="panel detail"><div className="panel-title"><h2>{page.detailTitle[lang]}</h2><span>{t.details}</span></div><DataGrid rows={detail} pageId={page.id} lang={lang}/></section></section>
      <PageInsight pageId={page.id} values={mart.current} previous={comparisonAvailable?mart.previous:{}} trend={trend} breakdown={breakdown} detail={detail} lang={lang}/>
      <section className="trust"><div><h2>{t.trust}</h2><p>{data.meta.limitations[lang]}</p>{page.id === 'trust' && <MartVerifier file="mart_response_performance.parquet" lang={lang}/>}</div><div><span>Built</span><b>{data.meta.builtAt}</b></div><div><span>Rows</span><b>{data.meta.rows.toLocaleString()}</b></div></section>
      </>}
    </>}
    </main>
    <footer><span>Clearline · Portfolio case by Victor N.</span><a href="mailto:victorn198@outlook.com">{t.contact}<ExternalLink size={14} /></a></footer>
  </div>
}
