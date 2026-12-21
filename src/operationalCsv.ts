/** Serialize only approved view rows; preserve numeric values but keep strings literal in spreadsheets. */
export function evidenceCsv(rows: Record<string,string|number>[]):string {
  if(!rows.length)return ''
  const keys=Object.keys(rows[0])
  const cell=(v:unknown)=>{
    const text=String(v??''),safe=typeof v==='string'&&/^[\s\uFEFF]*[=+@-]/.test(text)?"'"+text:text
    return '"'+safe.replaceAll('"','""')+'"'
  }
  return [keys.map(cell).join(','),...rows.map(row=>keys.map(k=>cell(row[k])).join(','))].join('\n')
}
