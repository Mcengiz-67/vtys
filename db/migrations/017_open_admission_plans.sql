update events e set requirements_status='complete',updated_at=now()
from event_source_details s
where s.event_id=e.id and e.source='izmir-open-data' and e.requirements_status='unknown'
  and e.application_required='no' and s.admission='Ücretsiz, biletsiz giriş'
  and e.description !~* '(rezervasyon|ön kayıt|ön başvuru|davetiye|katılım şart)';
