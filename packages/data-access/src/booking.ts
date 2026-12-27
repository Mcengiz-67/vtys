import type { PoolClient } from 'pg'
import { createHash } from 'node:crypto'
import { asInstant,dayOffset } from '../../domain/src/plans.ts'
import type { PlanRequest } from '../../domain/src/plans.ts'

export async function bookingState(db:PoolClient,user:string,plan:PlanRequest){
 const start=asInstant(plan.startDate,'00:00'),end=asInstant(dayOffset(plan.endDate,1),'00:00')
 const {rows}=plan.groupId
  ?await db.query('select * from sana_group_busy($1,$2,$3) order by event_id',[plan.groupId,start,end])
  :await db.query(`select e.id event_id,e.starts_at,e.ends_at
    from calendar_entries c join events e on e.id=c.event_id where c.user_id=$1 and e.status='published'
    and e.starts_at<$3 and e.ends_at>$2 order by e.id`,[user,start,end])
 const canonical=rows.map(r=>[r.event_id,new Date(r.starts_at).toISOString(),new Date(r.ends_at).toISOString()])
 return {rows,stamp:createHash('sha256').update(JSON.stringify(canonical)).digest('hex')}
}
