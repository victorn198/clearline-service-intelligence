// @vitest-environment jsdom
import {render,screen,cleanup,fireEvent} from '@testing-library/react'
import {afterEach,describe,expect,it,vi} from 'vitest'
import {MetricCard, TrendChart, BarChart} from './components'
import type {Metric} from './types'
vi.mock('echarts-for-react/lib/core',()=>({default:()=>null}))
afterEach(cleanup)
const m:Metric={id:'events',label:{en:'Events',pt:'Eventos'},value:10,previous:0,format:'integer',improvement:'neutral'}
describe('chart evidence presentation',()=>{
 it('does not manufacture a relative percentage with a zero or unavailable denominator',()=>{
   const {container,rerender}=render(<MetricCard metric={m} lang="en" prior="prior"/>)
   expect(container.querySelector('.delta')?.textContent).toContain('no comparison base')
   rerender(<MetricCard metric={{...m,value:NaN,previous:2}} lang="en" prior="prior"/>)
   expect(container.querySelector('strong')?.textContent).toBe('—')
   rerender(<MetricCard metric={{...m,value:0,previous:2}} lang="en" prior="prior"/>)
   expect(container.querySelector('strong')?.textContent).toBe('0')
   expect(container.querySelector('.delta')?.textContent).toContain('−100%')
 })
 it('changes the readout with chart mode and marks an undefined change as unavailable',()=>{
   const {container,rerender}=render(<TrendChart data={[{label:'A',value:10},{label:'B',value:30}]} lang="en"/>)
   fireEvent.click(screen.getByRole('button',{name:'Index 100'}));expect(container.querySelector('.trend-readout strong')?.textContent).toBe('300')
   fireEvent.click(screen.getByRole('button',{name:'Change %'}));expect(container.querySelector('.trend-readout strong')?.textContent).toBe('200%')
   rerender(<TrendChart data={[{label:'A',value:0},{label:'B',value:30}]} lang="en"/>)
   expect(container.querySelector('.trend-readout strong')?.textContent).toBe('—')
 })
 it('divides by the entire scope rather than the top groups received',()=>{
   render(<BarChart data={[{name:'A',value:20,previous:2}]} currentTotal={100} priorTotal={10} lang="en"/>)
   fireEvent.click(screen.getByRole('button',{name:'Share'}))
   expect(screen.getByRole('table',{hidden:true}).textContent).toContain('A20%20%')
 })
})
