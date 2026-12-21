import { useState } from 'react'
import { CheckCircle2, DatabaseZap, LoaderCircle } from 'lucide-react'
import type { Lang } from './types'
import {readIndex,verifiedBytes} from './integrity'

export function MartVerifier({ file, lang }: { file: string; lang: Lang }) {
  const [state, setState] = useState<'idle'|'loading'|'ready'|'error'>('idle')
  const [rows, setRows] = useState(0)
  const verify = async () => {
    setState('loading')
    try {
      const base=new URL('data/',document.baseURI).href, index=await readIndex(base)
      const entry=index.source[file]
      if(!entry || !Number.isSafeInteger(entry.rows) || entry.rows<0)throw Error('Unsupported source')
      await verifiedBytes(new URL(file,base),entry.sha256)
      setRows(entry.rows); setState('ready')
    } catch { setState('error') }
  }
  return <button className={`mart-verify ${state}`} onClick={verify} disabled={state === 'loading'}>
    {state === 'loading' ? <LoaderCircle className="spin" size={17}/> : state === 'ready' ? <CheckCircle2 size={17}/> : <DatabaseZap size={17}/>}
    {state === 'ready' ? `${rows.toLocaleString()} ${lang === 'pt' ? 'linhas no mart; arquivo confere com a versão' : 'rows in the mart; file matches the release'}` : state === 'error' ? (lang === 'pt' ? 'Falha na verificação local' : 'Local verification failed') : (lang === 'pt' ? 'Verificar arquivo do mart' : 'Verify mart file')}
  </button>
}
