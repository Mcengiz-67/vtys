import { describe,expect,it } from 'vitest'
import { budgetFit,groupScore,score,available } from '../../packages/domain/src/score.ts'
import { budgetAllows,overlaps } from '../../packages/domain/src/plans.ts'
import { weatherAt } from '../../packages/integrations/src/providers.ts'
describe('öneri puanlaması',()=>{
 it('bilinmeyen bileşenleri ağırlıktan çıkarır',()=>{
  expect(score({interest:1,budget:0}).score).toBe(67)
  expect(score({interest:1}).score).toBe(100)
  expect(score({}).score).toBeUndefined()
 })
 it('ücretsiz bütçe sıfırı ve ortak min/ortalama',()=>{
  expect(budgetFit(0,0,true)).toBe(1)
  expect(budgetFit(100,0,true)).toBe(0)
  expect(budgetFit(null,0,true)).toBeUndefined()
  expect(groupScore([100,50])).toBe(60)
 })
 it('İstanbul yerel müsaitlik aralığını kullanır',()=>{
  const slots=[{weekday:2,local_start:'09:00:00',local_end:'11:00:00'}]
  expect(available(slots,new Date('2026-12-15T06:00Z'),new Date('2026-12-15T08:00Z'))).toBe(1)
  expect(available(slots,new Date('2026-12-15T08:00Z'),new Date('2026-12-15T09:00Z'))).toBe(0)
 })
})
describe('plan ve sağlayıcı',()=>{
 it('gün ve dönem ücret sınırlarını ayrı toplar',()=>{
  const data=[{day:'2026-12-14',feeMinor:100},{day:'2026-12-15',feeMinor:80,travelCostMinor:20}]
  expect(budgetAllows(data,100,'daily')).toBe(true)
  expect(budgetAllows(data,100,'period')).toBe(false)
  expect(budgetAllows(data,99,'daily')).toBe(false)
 })
 it('bitişik zaman dilimleri örtüşmez',()=>{
  const a=new Date('2026-12-14T07:00Z'),b=new Date('2026-12-14T08:00Z'),c=new Date('2026-12-14T09:00Z')
  expect(overlaps(a,b,b,c)).toBe(false)
  expect(overlaps(a,c,b,c)).toBe(true)
 })
 it('yüksek yağış kapalı alanı öne çıkarır, stale tahmin skor vermez',()=>{
  const payload={state:'available' as const,data:{hourly:{time:['2026-12-14T08:00'],precipitation_probability:[75]}}}
  const t=new Date('2026-12-14T08:10Z')
  expect(weatherAt(payload,t,'indoor').value).toBe(1)
  expect(weatherAt(payload,t,'outdoor').value).toBe(0)
  expect(weatherAt({state:'stale'},t,'outdoor').value).toBeUndefined()
 })
})
