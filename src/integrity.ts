export type SnapshotIndex={schema:number;file:string;sha256:string;source:Record<string,{sha256:string;rows:number}>}
export async function readIndex(base:string):Promise<SnapshotIndex>{
  const r=await fetch(new URL('operational-index.json',base))
  if(!r.ok)throw new Error('Snapshot index unavailable')
  const index=await r.json()
  if(index.schema!==1||index.file!=='complaints-browser.bin'||!Array.isArray(index.columns)||!index.source)
    throw new Error('Invalid snapshot index')
  return index
}
export async function verifiedBytes(url:URL,expected:string):Promise<ArrayBuffer>{
  if(!/^[a-f0-9]{64}$/.test(expected))throw new Error('Invalid snapshot fingerprint')
  const r=await fetch(url);if(!r.ok)throw new Error('Snapshot unavailable')
  const bytes=await r.arrayBuffer()
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==expected)
    throw new Error('Snapshot does not match the release')
  return bytes
}
