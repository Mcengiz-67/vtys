-- Addresses published by the provincial culture directorate and the MEB.
insert into catalog_venue_districts (city_id,venue_key,district_id,location_source_url)
select c.id,fn_search_text(v.venue_name),d.id,v.source_url
from (values
 ('15','Burdur Kültür Merkezi','https://burdur.ktb.gov.tr/TR-70224/iletisim.html'),
 ('19','Çorum Devlet Tiyatrosu','https://okuldisiogrenme.eba.gov.tr/mekan-detay/corum-devlet-tiyatrosu-1890')
) as v(city_code,venue_name,source_url)
join cities c on c.code=v.city_code
join districts d on d.city_id=c.id and d.name='Merkez'
on conflict (city_id,venue_key) do nothing;

update events e set district_id=v.district_id
from event_source_details s,catalog_venue_districts v,cities c
where e.id=s.event_id and e.city_id=v.city_id and c.id=v.city_id and c.code in ('15','19')
  and fn_search_text(btrim(s.venue_name))=v.venue_key
  and e.district_id is null and e.venue_id is null and not e.demo;
