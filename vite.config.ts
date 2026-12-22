import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {stageData} from './scripts/site-assets.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
export default defineConfig(({mode,isPreview})=>{
  // Use a new empty public root. Never copy or serve the archival public directory.
  let stage:string|undefined
  const cleanup=()=>{if(stage){rmSync(stage,{recursive:true,force:true});stage=undefined}}
  if(mode!=='test'&&!isPreview){
    const cache=join(root,'.tmp');mkdirSync(cache,{recursive:true})
    stage=mkdtempSync(join(cache,'site-'))
    try {stageData(root,join(stage,'data'))} catch(e){cleanup();throw e}
  }
  return {
    publicDir:stage??false,
    base:'./',worker:{format:'es'},
    plugins:[react(),{name:'clearline-reviewed-files',
      configureServer(server){server.httpServer?.once('close',cleanup)},
      writeBundle(){cleanup()}
    }],
    build:{rollupOptions:{onwarn(warning,handler){if(warning.code==='UNRESOLVED_IMPORT')throw Error(warning.message); handler(warning)},output:{manualChunks:{
      react:['react','react-dom'],
      charts:['echarts/core','echarts/charts','echarts/components','echarts/renderers','echarts/features','echarts-for-react/lib/core'],
      table:['@tanstack/react-table']
    }}}},
    server:{host:'127.0.0.1',fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/narrative-lab.json','**/data/raw/**']},
      watch:{ignored:['**/.tmp/**','**/.venv/**','**/__pycache__/**','**/.pytest_cache/**','**/target/**']}}
  }
})
