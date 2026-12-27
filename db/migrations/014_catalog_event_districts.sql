create table catalog_venue_districts (
 city_id uuid not null,
 venue_key text not null,
 district_id uuid not null,
 primary key (city_id,venue_key),
 foreign key (district_id,city_id) references districts(id,city_id)
);

-- Exact venue names checked against venue, municipality or organiser addresses.
insert into catalog_venue_districts (city_id,venue_key,district_id)
select c.id,fn_search_text(v.venue_name),d.id
from (values
 ('34','AKM Türk Telekom Opera Salonu','Beyoğlu'),
 ('34','Ataköy Marina Açık Hava Sahnesi','Bakırköy'),
 ('34','Bonus Parkorman','Sarıyer'),
 ('34','Bostancı Gösteri Merkezi','Kadıköy'),
 ('34','Caddebostan Kültür Merkezi Büyük Salon','Kadıköy'),
 ('34','Duru Tiyatro Watergarden Performans Merkezi','Ataşehir'),
 ('34','İstanbul Kongre Merkezi Harbiye Oditoryumu','Şişli'),
 ('34','JJ Arena','Ataşehir'),
 ('34','Jolly Joker Kartal İstMarina','Kartal'),
 ('34','Jolly Joker Vadistanbul','Sarıyer'),
 ('34','Kadıköy Eğitim Sahnesi','Kadıköy'),
 ('34','Kırım Kilisesi','Beyoğlu'),
 ('34','KüçükÇiftlik Park','Şişli'),
 ('34','Küçükçekmece Cennet Kültür ve Sanat Merkezi','Küçükçekmece'),
 ('34','Leyla Gencer Opera ve Sanat Merkezi','Bakırköy'),
 ('34','Maximum UNIQ Hall','Sarıyer'),
 ('34','Ora Arena','Bayrampaşa'),
 ('34','Sahne Dragos','Maltepe'),
 ('34','Sancaktepe Sahnesi','Sancaktepe'),
 ('34','Turkcell Basketbol Gelişim Merkezi','Zeytinburnu'),
 ('34','Ülker Spor ve Etkinlik Salonu','Ataşehir'),
 ('34','Volkswagen Arena','Sarıyer'),
 ('34','Yahya Kemal Beyatlı Gösteri Merkezi','Küçükçekmece'),
 ('34','Zorlu PSM - Turkcell Sahnesi','Beşiktaş'),
 ('41','Çayırova Belediyesi Spor Kompleksi','Çayırova'),
 ('45','Bülent Ciğeroğlu Kültür Salonu','Akhisar'),
 ('45','Ferdi Zeyrek Millet Çarşısı İsmail Hakkı Tonguç Konferans Salonu','Yunusemre'),
 ('45','Manisa Büyükşehir Belediyesi Şehir Tiyatroları Sahnesi','Şehzadeler'),
 ('45','Salihli Zafer Keskiner Şehir Tiyatrosu','Salihli'),
 ('45','Salihli Sanat Tiyatrosu & Akademisi','Salihli')
) as v(city_code,venue_name,district_name)
join cities c on c.code=v.city_code
join districts d on d.city_id=c.id and d.name=v.district_name;

create function fn_catalog_district(target_city uuid, supplied_name text, place_name text, place_address text)
returns uuid language sql stable set search_path=pg_catalog,public as $$
 with local_districts as (
  select d.id,public.fn_search_text(d.name) as district_key
  from public.districts d where d.city_id=target_city
 ), candidates(district_id,priority) as (
  select id,1 from local_districts where district_key=public.fn_search_text(btrim(supplied_name))
  union all
  select district_id,2 from public.catalog_venue_districts
   where city_id=target_city and venue_key=public.fn_search_text(btrim(place_name))
  union all
  select d.id,3 from local_districts d
   where d.district_key<>'merkez' and (
    exists (select from regexp_split_to_table(concat_ws(' · ',place_name,place_address),'[,/·|]') as p(part)
            where public.fn_search_text(btrim(p.part))=d.district_key)
    or public.fn_search_text(btrim(place_name)) like d.district_key || ' belediyesi %'
   )
 )
 select case when count(distinct district_id)=1 then min(district_id::text)::uuid end
 from candidates group by priority order by priority limit 1
$$;

-- Correct venue metadata while keeping existing event and user reference IDs.
update event_source_details s set venue_name=v.venue_name
from events e, (values
 ('bubilet-reviewed-34','99f000d86016543dbda558c1351b03ee','Turkcell Basketbol Gelişim Merkezi'),
 ('bubilet-reviewed-34','39e5b0bb2fc8643963765542548adb59','Turkcell Basketbol Gelişim Merkezi'),
 ('bubilet-reviewed-34','b54298031981ca1c95c55d4535b5a49e','Turkcell Basketbol Gelişim Merkezi'),
 ('bubilet-reviewed-41','a624383e18335763dc37bdfe7940b506','Çayırova Belediyesi Spor Kompleksi'),
 ('bubilet-reviewed-41','0698e5281338318ca23b582cfb9a0e07','Çayırova Belediyesi Spor Kompleksi')
) as v(source,external_id,venue_name)
where e.id=s.event_id and (e.source,s.external_id)=(v.source,v.external_id)
  and s.venue_name='Image†cdn.bubilet.com.tr';

with locations as (
 select e.id,fn_catalog_district(e.city_id,null,s.venue_name,s.venue_address) as district_id
 from events e join event_source_details s on s.event_id=e.id
 where e.district_id is null and e.venue_id is null and not e.demo
)
update events e set district_id=l.district_id
from locations l where e.id=l.id and l.district_id is not null;
