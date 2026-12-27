create function pg_temp.demo(kind text,n integer) returns uuid language sql immutable as $$
 select md5('sana-demo:'||kind||':'||n)::uuid
$$;
insert into cities(id,name,code,latitude,longitude)
select pg_temp.demo('city',n),name,code,lat,lon from (values
 (1,'Manisa','45',38.6191,27.4289),(2,'İzmir','35',38.4237,27.1428),
 (3,'İstanbul','34',41.0082,28.9784),(4,'Ankara','06',39.9208,32.8541)
) x(n,name,code,lat,lon) on conflict do nothing;
insert into districts(id,city_id,name,latitude,longitude)
select pg_temp.demo('district',n),pg_temp.demo('city',city),name,lat,lon from (values
 (1,1,'Yunusemre',38.6282,27.3788),(2,1,'Şehzadeler',38.6145,27.4320),
 (3,2,'Konak',38.4197,27.1289),(4,2,'Bornova',38.4675,27.2171),
 (5,3,'Kadıköy',40.9916,29.0279),(6,3,'Beşiktaş',41.0438,29.0094),
 (7,4,'Çankaya',39.8939,32.8563),(8,4,'Altındağ',39.9489,32.8741)
) x(n,city,name,lat,lon) on conflict do nothing;
insert into categories(id,name)
select pg_temp.demo('category',n::integer),name from unnest(array[
 'Eğitim ve kurslar','Kültür ve sanat','Spor','Gençlik kampları','Kariyer ve sertifika',
 'Gönüllülük ve sosyal sorumluluk','Aile ve çocuk','Gezi ve turizm','Bilim ve teknoloji','Sosyal fırsatlar'
]) with ordinality v(name,n) on conflict do nothing;
insert into interests(id,name)
select pg_temp.demo('interest',n::integer),name from unnest(array[
 'Yazılım','Sinema','Doğa','Tarih','Dil öğrenimi','Tasarım','Yürüyüş','Müzik'
]) with ordinality v(name,n) on conflict do nothing;
insert into users(id,email,password_hash,role)
select pg_temp.demo('user',n),mail,current_setting('sana.demo_hash'),role from (values
 (1,'ahmet@example.org','citizen'),(2,'deniz@example.org','citizen'),(3,'ece@example.org','citizen'),
 (4,'irem@example.org','citizen'),(5,'mert@example.org','citizen'),(6,'kurum1@example.org','institution'),
 (7,'kurum2@example.org','institution'),(8,'admin@example.org','admin')
) v(n,mail,role) on conflict do nothing;
insert into user_profiles(user_id,display_name,age_min,age_max,city_id,district_id,occupation,education,budget,max_distance_km,onboarding_done,availability_declared)
select pg_temp.demo('user',n),name,amin,amax,pg_temp.demo('city',1),pg_temp.demo('district',1),occupation,education,budget,distance,true,n<=5
from (values
 (1,'Ahmet · Demo',20,24,'Öğrenci','Üniversite',500,15),
 (2,'Deniz · Demo',15,17,'Öğrenci','Lise',100,8),
 (3,'Ece · Demo',25,29,'Çalışan','Üniversite',250,50),
 (4,'İrem · Demo',17,20,'Öğrenci','Lise',50,10),
 (5,'Mert · Demo',60,64,'Emekli','Lise',0,4),
 (6,'Kurum Yetkilisi A · Demo',null,null,null,null,null,null),
 (7,'Kurum Yetkilisi B · Demo',null,null,null,null,null,null),
 (8,'Yönetici · Demo',null,null,null,null,null,null)
) v(n,name,amin,amax,occupation,education,budget,distance) on conflict do nothing;
insert into user_interests select pg_temp.demo('user',n),pg_temp.demo('interest',i) from (values(1,1),(1,2),(1,3),(2,1),(2,6),(3,4),(4,5),(5,7)) v(n,i) on conflict do nothing;
insert into user_categories select pg_temp.demo('user',n),pg_temp.demo('category',i) from (values(1,9),(1,1),(2,1),(3,2),(4,5),(5,3)) v(n,i) on conflict do nothing;
insert into user_availability(id,user_id,weekday,local_start,local_end)
select pg_temp.demo('hours',n*10+day),pg_temp.demo('user',n),day,'08:00','22:00'
from generate_series(1,5) n cross join generate_series(1,7) day on conflict do nothing;
insert into goals(id,user_id,title)
values(pg_temp.demo('goal',1),pg_temp.demo('user',1),'Yazılım alanında gelişmek')
on conflict do nothing;
insert into goal_categories values(pg_temp.demo('goal',1),pg_temp.demo('category',9)) on conflict do nothing;
insert into institutions(id,name,city_id,official_url,verification_status,verified_by,verified_at,demo)
select pg_temp.demo('inst',n),name||' · Demo',pg_temp.demo('city',(n-1)/2+1),'https://example.org/',
 case when n in (1,3) then 'verified' else 'pending' end,
 case when n in (1,3) then pg_temp.demo('user',8) end,
 case when n in (1,3) then ((select value from demo_config where name='anchor')::date at time zone 'Europe/Istanbul') end,true
from unnest(array['Spil Eğitim Merkezi','Gediz Sanat Evi','Körfez Kültür Atölyesi','Ege Bilim Topluluğu',
 'Marmara Kent Merkezi','Boğaz Gençlik Atölyesi','Anadolu Tasarım Evi','Başkent Doğa Topluluğu']) with ordinality v(name,n64)
cross join lateral (select n64::integer n) z on conflict do nothing;
insert into institution_members(institution_id,user_id)
values(pg_temp.demo('inst',1),pg_temp.demo('user',6)),(pg_temp.demo('inst',2),pg_temp.demo('user',7))
on conflict do nothing;
insert into venues(id,district_id,name,address,latitude,longitude,accessibility_info)
select pg_temp.demo('venue',n),d.id,case n when 1 then 'Spil Atölyesi' when 2 then 'Gediz Sahnesi' else d.name||' Kent Noktası' end,
 'Demo katalog konumu',d.latitude+(n%3)*0.006,d.longitude+(n%4)*0.008,case when n%2=0 then 'Basamaksız giriş' end
from generate_series(1,24) n join districts d on d.id=pg_temp.demo('district',(n-1)%8+1) on conflict do nothing;
insert into venue_hours(id,venue_id,weekday,opens,closes,source)
select pg_temp.demo('venue-hours',n*10+day),pg_temp.demo('venue',n),day,'09:00','19:00','demo'
from generate_series(1,24) n cross join generate_series(1,7) day on conflict do nothing;
insert into places(id,venue_id,category_id,name,description,estimated_fee,duration_minutes,environment,source,demo)
select pg_temp.demo('place',n),pg_temp.demo('venue',n),pg_temp.demo('category',case when n%3=0 then 2 else 8 end),
 (array['Kent Belleği Müzesi','Manzara Noktası','Tarih Rotası','Mahalle Galerisi','Kent Bahçesi'])[1+(n-1)%5]||' · Demo',
 'Gezi akışını denemek için katalog noktası.',case when n%7=0 then null else n%4*25 end,45,
 case when n%2=0 then 'outdoor' else 'indoor' end,'demo',true
from generate_series(1,20) n on conflict do nothing;
insert into events(id,institution_id,category_id,city_id,district_id,venue_id,title,description,starts_at,ends_at,fee,capacity,min_age,
 application_required,application_deadline,application_url,requirements_status,environment,accessibility_info,status,published_at,source,demo)
select pg_temp.demo('event',n),pg_temp.demo('inst',inst),pg_temp.demo('category',category),pg_temp.demo('city',(inst-1)/2+1),
 case when n%14<>0 then pg_temp.demo('district',inst) end,
 case when n%14<>0 then pg_temp.demo('venue',inst) end,
 (array['Python ile İlk Adım','Belediye Tiyatrosu','Spil Doğa Yürüyüşü','Yazılım Kampı 18+','Genç Kodlama Atölyesi',
 'İngilizce Konuşma Kulübü','Hafta Sonu Sergisi','Gönüllü Bahçe Günü','Kent Tarihi Gezisi','Kariyer Buluşması'])[1+(n-1)%10]
 ||case when n>10 then ' / '||n else '' end,
 'Kurgusal demo ilanı. Saat, ücret ve koşullar örnek amaçlıdır.',
 case when n%13<>0 then starts end,case when n%13<>0 then starts+interval '2 hours' end,
 case when n%11=0 then null when n%3=1 then 0 else n%5*35 end,30,
 case when n=4 or n%10=4 then 18 when n=5 then 12 end,
 case when n%4=0 or n=1 then 'yes' when n%13=0 then 'unknown' else 'no' end,
 case when n%4=0 or n=1 then starts-interval '12 hours' end,
 case when n%4=0 or n=1 then 'https://example.org/' end,
 case when n%7=0 then 'unknown' else 'complete' end,
 case when n in (3,8) or n%3=0 then 'outdoor' else 'indoor' end,
 case when n%2=0 then 'Basamaksız giriş' end,
 case when n=16 then 'draft' when n=17 then 'cancelled' when n=18 then 'archived' else 'published' end,
 case when n<>16 then (base-30)::timestamp at time zone 'Europe/Istanbul' end,'demo',true
from generate_series(1,60) n
cross join (select value::date base from demo_config where name='anchor') cfg
cross join lateral (select case when n<=10 then case n when 2 then 2 else 1 end else 1+(n-1)%8 end inst,
 case n when 1 then 9 when 2 then 2 when 3 then 3 when 4 then 9 when 5 then 9 else 1+(n-1)%10 end category) v
cross join lateral (select ((base+case when n=19 then -2 when n<=5 then 1 else 2+n%9 end)
    +make_time(case n when 1 then 10 when 2 then 12 when 3 then 15 else 10+n%8 end,0,0)) at time zone 'Europe/Istanbul' starts) s
on conflict do nothing;
insert into event_interests
select pg_temp.demo('event',n),pg_temp.demo('interest',case when n<=5 then (array[1,2,3,1,1])[n] else 1+n%8 end) from generate_series(1,60) n on conflict do nothing;
insert into event_documents(id,event_id,name,required)
select pg_temp.demo('document',n),pg_temp.demo('event',n),'Kurumun istediği kimlik belgesi',true
from generate_series(1,60) n where n=1 or n%4=0 on conflict do nothing;
insert into event_requirements(id,event_id,kind,description,operator,required)
values(pg_temp.demo('requirement',7),pg_temp.demo('event',7),'manual','Kurum ön görüşmesi','manual',true) on conflict do nothing;
insert into favorites(user_id,event_id)
values(pg_temp.demo('user',1),pg_temp.demo('event',2)),(pg_temp.demo('user',2),pg_temp.demo('event',17)) on conflict do nothing;
insert into attendance_history(user_id,event_id,attended_at)
select pg_temp.demo('user',1),id,starts_at from events where id=pg_temp.demo('event',19) on conflict do nothing;
insert into event_metrics(id,event_id,metric_type,occurred_at,session_key,dedupe_key)
select pg_temp.demo('metric',n),e.id,case n%2 when 0 then 'impression' else 'view' end,e.published_at+interval '1 day',
 'demo-'||n,'demo-'||n from generate_series(1,50) n join events e on e.id=pg_temp.demo('event',1+n%10)
on conflict do nothing;
insert into event_metrics(id,event_id,metric_type,occurred_at,session_key,dedupe_key,exposure_id)
select pg_temp.demo('click',n),m.event_id,'apply_click',m.occurred_at+interval '5 minutes',m.session_key,'demo-click-'||n,m.id
from generate_series(2,20,2) n join event_metrics m on m.id=pg_temp.demo('metric',n) on conflict do nothing;
