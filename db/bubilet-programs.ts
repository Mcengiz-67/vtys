import type { Program } from './reviewed-event-programs.ts'
import snapshot from './bubilet-province-snapshot.json' with { type: 'json' }

const bubiletOrigin = 'https://www.bubilet.com.tr'
const cityUrl = bubiletOrigin + '/manisa'
const manisaPosters: Record<string, string> = snapshot.manisaPosters
const venues = {
  ferdiZeyrek: 'Ferdi Zeyrek Millet Çarşısı İsmail Hakkı Tonguç Konferans Salonu',
  salihli: 'Salihli Zafer Keskiner Şehir Tiyatrosu',
  manisa: 'Manisa Büyükşehir Belediyesi Şehir Tiyatroları Sahnesi',
  soma: 'Soma Belediyesi Atatürk Kültür Merkezi',
  bulentCigeroglu: 'Bülent Ciğeroğlu Kültür Salonu',
  salihliSanat: 'Salihli Sanat Tiyatrosu & Akademisi',
}

type Session = [slug: string, title: string, day: string, time: string, venue: keyof typeof venues,
  category: 'Konser' | 'Tiyatro' | 'Stand Up', fee: number, admission?: 'Başlangıç fiyatı' | 'Kampanyalı fiyat']

// Session facts reviewed on the source pages. This dated snapshot has no automated upstream requests.
const sessions: Session[] = [
  ['soguk-savas-', 'Soğuk Savaş', '2026-12-19', '20:00', 'salihli', 'Stand Up', 700, 'Başlangıç fiyatı'],
  ['-cambazin-cenazesi-', 'Cambazın Cenazesi', '2026-12-20', '18:00', 'manisa', 'Tiyatro', 250],
  ['sefilleroyunu', 'Sefiller Oyunu', '2026-12-23', '20:00', 'salihli', 'Tiyatro', 450, 'Başlangıç fiyatı'],
  ['etekler-ve-pantolonlar-oyunu', 'Etekler ve Pantolonlar Oyunu', '2026-12-25', '19:00', 'soma', 'Tiyatro', 1500],
  ['macbeth-oyunu', 'Macbeth Oyunu', '2026-12-25', '20:00', 'salihli', 'Tiyatro', 537.6, 'Kampanyalı fiyat'],
  ['etekler-ve-pantolonlar-oyunu', 'Etekler ve Pantolonlar Oyunu', '2026-12-25', '21:00', 'soma', 'Tiyatro', 1200, 'Kampanyalı fiyat'],
  ['hastalik-hastasi-oyunu', 'Hastalık Hastası Oyunu', '2027-01-10', '20:00', 'manisa', 'Tiyatro', 1000, 'Başlangıç fiyatı'],
  ['ozgur-turhan-yepyenisi', 'Özgür Turhan - Yepyenisi', '2027-01-12', '20:30', 'ferdiZeyrek', 'Stand Up', 1120, 'Başlangıç fiyatı'],
  ['ozgur-turhan-yepyenisi', 'Özgür Turhan - Yepyenisi', '2027-01-14', '20:30', 'salihli', 'Stand Up', 1232, 'Başlangıç fiyatı'],
  ['samhal-ismail-string-quartet', 'Şamhal İsmail & String Quartet', '2027-01-15', '19:00', 'salihli', 'Konser', 500],
  ['soner-arica-konseri-', 'Soner Arıca Konseri', '2027-01-15', '20:30', 'ferdiZeyrek', 'Konser', 1500, 'Başlangıç fiyatı'],
  ['kaan-tangoze--', 'Kaan Tangöze', '2027-01-16', '20:30', 'ferdiZeyrek', 'Konser', 1500, 'Başlangıç fiyatı'],
  ['ask-reyonu', 'Aşk Reyonu', '2027-01-19', '20:00', 'salihli', 'Tiyatro', 1000, 'Başlangıç fiyatı'],
  ['le-tartuffe', 'Tartuffe', '2027-01-19', '20:30', 'manisa', 'Tiyatro', 500, 'Başlangıç fiyatı'],
  ['sulun-osman', 'Sülün Osman', '2027-01-29', '20:00', 'salihliSanat', 'Tiyatro', 500],
  ['ruh-okuzum-oyunu', 'Ruh Öküzüm Oyunu', '2027-01-31', '20:00', 'ferdiZeyrek', 'Tiyatro', 1415],
  ['mahser-i-cumbus-oyunu', 'Mahşer-i Cümbüş Oyunu', '2027-02-22', '20:00', 'salihli', 'Tiyatro', 1120, 'Başlangıç fiyatı'],
  ['hiraizerdus-konseri', 'HiraiZerdüş', '2027-02-23', '20:30', 'ferdiZeyrek', 'Konser', 1250, 'Başlangıç fiyatı'],
  ['-kuyucakli-yusuf--', 'Kuyucaklı Yusuf', '2027-02-26', '20:30', 'ferdiZeyrek', 'Tiyatro', 800],
  ['ortadaki-oyun', 'Ortadaki Oyun Tiyatro Oyunu', '2027-02-27', '20:30', 'salihli', 'Tiyatro', 999, 'Başlangıç fiyatı'],
  ['-kurk-mantolu-madonna-', 'Kürk Mantolu Madonna', '2027-03-14', '20:30', 'ferdiZeyrek', 'Tiyatro', 800],
  ['-kurk-mantolu-madonna-', 'Kürk Mantolu Madonna', '2027-03-17', '20:30', 'salihli', 'Tiyatro', 800],
  ['ahmed-arif', 'Ahmed Arif', '2027-03-19', '20:00', 'salihli', 'Tiyatro', 600, 'Başlangıç fiyatı'],
  ['candles-and-echoes-sezen-aksu-sarkilari', 'Candles and Echoes: Sezen Aksu Şarkıları', '2027-03-27', '20:30', 'ferdiZeyrek', 'Konser', 890, 'Başlangıç fiyatı'],
  ['lady-macbeth-oyunu', 'Lady Macbeth Oyunu', '2027-04-02', '20:00', 'ferdiZeyrek', 'Tiyatro', 1000, 'Başlangıç fiyatı'],
  ['candles-and-echoes-sezen-aksu-sarkilari', 'Candles and Echoes: Sezen Aksu Şarkıları', '2027-04-10', '20:15', 'bulentCigeroglu', 'Konser', 890, 'Başlangıç fiyatı'],
]

const manisaProgram: Program = {
  source: 'bubilet-reviewed-45', sourceName: 'Bubilet', city: 'Manisa', cityCode: '45', institutionName: 'Bubilet',
  institutionUrl: bubiletOrigin + '/', url: cityUrl, completeSnapshot: false,
  sessions: sessions.map(([slug, title, day, time, venue, category, fee, admission]) => ({
    title, day, time, venue: venues[venue], category, fee, admission: admission ?? 'Biletli',
    url: `${cityUrl}/etkinlik/${slug}`, imageUrl: manisaPosters[slug],
  })),
}

export const reviewedBubiletPrograms: Program[] = [manisaProgram, ...snapshot.provinces.map(province => {
  const url = `${bubiletOrigin}/${province.slug}`
  return {
    source: `bubilet-reviewed-${province.code}`, sourceName: 'Bubilet', city: province.name, cityCode: province.code,
    institutionName: 'Bubilet', institutionUrl: bubiletOrigin + '/', url, completeSnapshot: false,
    sessions: province.sessions.map(({ slug, ...session }) => ({ ...session, url: `${url}/etkinlik/${slug}` })),
  }
})]
