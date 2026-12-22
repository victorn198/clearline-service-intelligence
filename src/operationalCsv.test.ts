import {expect,it} from 'vitest'
import {evidenceCsv} from './operationalCsv'
it('keeps spreadsheet text literal and does not stringify numeric signs as formula prefixes',()=>{
  expect(evidenceCsv([{label:' =1+1',quote:'A, "B"',value:-1}])).toBe('"label","quote","value"\n"\' =1+1","A, ""B""","-1"')
  expect(evidenceCsv([])).toBe('')
})
