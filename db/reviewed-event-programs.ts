type Announcement = {
  title: string
  day: string
  time?: string
  endTime?: string
  lastDay?: string
  category: string
  venue: string
  district?: string
  url?: string
  imageUrl?: string
  identityVenue?: string
  fee?: number
  admission?: string
  openAdmission?: boolean
  latitude?: number
  longitude?: number
}

export type Program = {
  source: string
  sourceName: string
  cityCode: string
  city: string
  institutionName: string
  institutionUrl: string
  url: string
  completeSnapshot?: boolean
  sessions: Announcement[]
}

const antalyaHall = 'AKM Aspendos Salonu'
const antalyaStage = 'Yıldız Kenter Sahnesi'
const operaHall = 'Haşim İşcan Kültür Merkezi'
const trabzonVenue = 'Hamamizade İhsan Bey Kültür ve Sanat Merkezi'
const trabzonAdmission = { fee: 0, admission: 'Ücretsiz · Belediye takviminden rezervasyon' }
const samsunTalk = 'Bir de Böyle Düşün · Behçet Yalın Özkara'
const samsunTalkUrl = 'https://samsun.bel.tr/guncel/etkinlikler/prof-dr-behcet-yalin-ozkara-ile-bir-de-boyle-dusun'
const samsunMeet = 'Gönülden Gönüle · Saliha Erdim'
const samsunMeetUrl = 'https://samsun.bel.tr/guncel/etkinlikler/saliha-erdim-ile-gonulden-gonule-aralik-ayi'

// Reviewed schedule facts from public December 2026 announcements. The original texts and posters stay on the source pages.
export const reviewedPrograms: Program[] = [
  {
    source: 'manisa-panayir-reviewed', sourceName: 'Manisa Meydan Gazetesi · Belediye Kültür Programı', cityCode: '45',
    city: 'Manisa', institutionName: 'Manisa Büyükşehir Belediyesi', institutionUrl: 'https://www.manisa.bel.tr/',
    url: 'https://www.manisameydangazetesi.com.tr/manisada-aralik-ayi-kultur-ve-sanat-etkinlikleri-belli-oldu/110105',
    sessions: Array.from({ length: 6 }, (_, index) => ({ title: 'Manisa Yeni Yıl Panayırı', day: `2026-12-${25 + index}`,
      time: '11:00', endTime: '23:00', venue: 'Ulupark', district: 'Şehzadeler', category: 'Festival',
      fee: 0, admission: 'Ücretsiz · Herkese açık', openAdmission: true, latitude: 38.61345, longitude: 27.42659 })),
  },
  {
    source: 'bilecik-university-reviewed', sourceName: 'Bilecik Şeyh Edebali Üniversitesi', cityCode: '11',
    city: 'Bilecik', institutionName: 'Bilecik Şeyh Edebali Üniversitesi', institutionUrl: 'https://bilecik.edu.tr/',
    url: 'https://bilecik.edu.tr/main/Icerik/tub-tak-bilim-soylesisi_b68',
    sessions: [{ title: 'TÜBİTAK Bilim Söyleşisi: Gömülü Sistemlerde Yapay Zekâ', category: 'Söyleşi',
      day: '2026-12-24', time: '15:30', venue: 'Bilecik Şeyh Edebali Üniversitesi Millî Teknoloji Atölyesi',
      imageUrl: 'https://www.bilecik.edu.tr/dosya/1/45875/45875_2113_WhatsApp%20Image%202026-12-14%20at%2015.31.21.jpeg' }],
  },
  {
    source: 'bitlis-theatre-reviewed', sourceName: 'Biletinial', cityCode: '13', city: 'Bitlis',
    institutionName: 'Biletinial', institutionUrl: 'https://biletinial.com/',
    url: 'https://biletinial.com/tr-tr/tiyatro/palto-the-overcoat',
    sessions: [{ title: 'Palto / The Overcoat', category: 'Tiyatro', day: '2027-01-08', time: '19:30',
      venue: 'Bitlis Kültür Merkezi', fee: 560, admission: 'Başlangıç fiyatı',
      imageUrl: 'https://b6s54eznn8xq.merlincdn.net/Uploads/Films/palto-the-overcoat-2026124141123321625a5d7bb4a0aafe35d554ebb1ea6.jpg' }],
  },
  {
    source: 'cankiri-university-reviewed', sourceName: 'Çankırı Karatekin Üniversitesi', cityCode: '18', city: 'Çankırı',
    institutionName: 'Çankırı Karatekin Üniversitesi', institutionUrl: 'https://karatekin.edu.tr/',
    url: 'https://karatekin.edu.tr/radyo-muzesi-gezisi--9936-etkinligi-icerigi.karatekin',
    sessions: [{ title: 'Radyo Müzesi gezisi', category: 'Müze gezisi', day: '2026-12-24', time: '12:30', endTime: '13:30',
      venue: 'Çankırı Radyo Müzesi', fee: 0, admission: 'Öğrencilere yönelik · Kayıt gerekmez',
      imageUrl: 'https://medya.karatekin.edu.tr/users/yagmuryasar/etkinlik/20261218_104413_e416e0faa226445d95abe145c3206558.png' }],
  },
  {
    source: 'kirikkale-university-reviewed', sourceName: 'Kırıkkale Üniversitesi', cityCode: '71', city: 'Kırıkkale',
    institutionName: 'Kırıkkale Üniversitesi', institutionUrl: 'https://kku.edu.tr/',
    url: 'https://kku.edu.tr/Anasayfa/Etkinlik/Index/10160',
    sessions: [{ title: 'Bilim Kafe: Neden Alıyoruz?', category: 'Söyleşi', day: '2026-12-22', time: '11:00',
      venue: 'Kırıkkale SODAM (Valilik Binası)',
      imageUrl: 'https://panel.kku.edu.tr/Content/anasayfa/21.%20Bilim%20Kafe%20Etkinli%C4%9Fi%20-%20Afi%C5%9F.png' }],
  },
  {
    source: 'antalya-culture-bulletin', sourceName: 'Antalya Büyükşehir Belediyesi Aralık Kültür Bülteni',
    cityCode: '07', city: 'Antalya', institutionName: 'Antalya Büyükşehir Belediyesi', institutionUrl: 'https://www.antalya.bel.tr/',
    url: 'https://mcmsmedia.antalya.bel.tr/MediaFolder/6770156cf267483097290291/2765ae2a-d3cf-4fb2-943c-f0ccae881065.pdf#page=2',
    sessions: [
      { title: 'Şeb-i Arus Anma Konseri', day: '2026-12-17', time: '20:00', venue: antalyaHall, category: 'Konser' },
      { title: 'İsmet İnönü’yü Anma Konseri', day: '2026-12-18', time: '20:30', venue: antalyaHall, category: 'Konser' },
      { title: 'Kuş Adımları', day: '2026-12-20', time: '13:00', venue: antalyaStage, category: 'Çocuk tiyatrosu',
        url: 'https://www.ast.gov.tr/oyun-detay/kus-adimlari',
        imageUrl: 'https://www.ast.gov.tr/Uploads/ef9c56802f6b43fcb3ec9569bb6382bc.jpg' },
      { title: 'Kuş Adımları', day: '2026-12-20', time: '15:00', venue: antalyaStage, category: 'Çocuk tiyatrosu',
        url: 'https://www.ast.gov.tr/oyun-detay/kus-adimlari',
        imageUrl: 'https://www.ast.gov.tr/Uploads/ef9c56802f6b43fcb3ec9569bb6382bc.jpg' },
      { title: 'Müze Konseri', day: '2026-12-21', time: '14:00', venue: 'Suna ve İnan Kıraç Kaleiçi Müzesi', category: 'Konser' },
      { title: 'Yılbaşı Festivali', day: '2026-12-21', lastDay: '2026-12-31', venue: 'Cam Piramit', category: 'Festival' },
      { title: 'Attila', day: '2026-12-22', time: '20:00', venue: operaHall, category: 'Opera',
        url: 'https://sanatcepte.gov.tr/etkinlik/etkinlik-detay/attila-antalya-dob',
        imageUrl: 'https://b6s54eznn8xq.merlincdn.net/Uploads/Films/attila-antalya-dob-2026524113228a6e8c01b644d4286ae798973aa8b5caa.jpg' },
      { title: 'Carmina Burana', day: '2026-12-24', time: '20:00', venue: operaHall, category: 'Bale',
        url: 'https://sanatcepte.gov.tr/etkinlik/etkinlik-detay/carmina-burana-antalya-dob',
        imageUrl: 'https://b6s54eznn8xq.merlincdn.net/Uploads/Films/carmina-burana-antalya-dob-2026107155141a766658c0c1497ca230ac06dc3c6cac.jpg' },
      { title: 'Yeni Yıl Özel Konseri', day: '2026-12-25', time: '20:30', venue: antalyaHall, category: 'Konser',
        url: 'https://sanatcepte.gov.tr/etkinlik/etkinlik-detay/yeni-yil-gala-konseri-pop-muzigin-senfonik-bulusmasi',
        imageUrl: 'https://b6s54eznn8xq.merlincdn.net/Uploads/Films/yeni-yil-gala-konseri%C2%A0-pop-muzigin-senfonik-bulusmasi-2026111713535132e583e6694340e4b1ad513c085bb382.jpg' },
      { title: 'Balon Ağacı', day: '2026-12-26', time: '14:00', venue: antalyaStage, category: 'Kukla tiyatrosu',
        url: 'https://www.ast.gov.tr/oyun-detay/balon-agaci',
        imageUrl: 'https://www.ast.gov.tr/Uploads/84adf5188a924e89a97f2fdca3940f26.jpg' },
      { title: 'Kuşlar', day: '2026-12-30', time: '20:00', venue: `${operaHall} Devlet Tiyatrosu Sahnesi`, category: 'Tiyatro',
        url: 'https://sanatcepte.gov.tr/etkinlik/etkinlik-detay/kuslar-antalya-dt',
        imageUrl: 'https://b6s54eznn8xq.merlincdn.net/Uploads/Films/kuslar-antalya-dt-2025107150558550c68fd4e146dbacda97d60f110674.jpg' },
    ],
  },
  {
    source: 'kayseri-municipal-announcements', sourceName: 'Kayseri Büyükşehir Belediyesi Etkinlik Takvimi',
    cityCode: '38', city: 'Kayseri', institutionName: 'Kayseri Büyükşehir Belediyesi', institutionUrl: 'https://www.kayseri.bel.tr/',
    url: 'https://www.kayseri.bel.tr/etkinlikler/tore',
    sessions: [{ title: 'Töre', day: '2026-12-17', time: '19:00', venue: 'Gültepe Kültür Merkezi', category: 'Tiyatro' }],
  },
  {
    source: 'samsun-municipal-announcements', sourceName: 'Samsun Büyükşehir Belediyesi Etkinlik Takvimi',
    cityCode: '55', city: 'Samsun', institutionName: 'Samsun Büyükşehir Belediyesi', institutionUrl: 'https://samsun.bel.tr/',
    url: 'https://samsun.bel.tr/guncel/etkinlikler',
    sessions: [
      { title: samsunTalk, day: '2026-12-19', time: '19:30', venue: 'Sezai Karakoç Canik Kültür Merkezi',
        category: 'Söyleşi', url: samsunTalkUrl, fee: 0,
        imageUrl: 'https://samsun.bel.tr/uploads/images/etkinlikler/prof-dr-behcet-yalin-ozkara-ile-bir-de-boyle-dusun.avif' },
      { title: samsunTalk, day: '2026-12-26', time: '19:30', venue: 'Alaçam Halk Eğitim Merkezi Konferans Salonu',
        category: 'Söyleşi', url: samsunTalkUrl, fee: 0,
        imageUrl: 'https://samsun.bel.tr/uploads/images/etkinlikler/prof-dr-behcet-yalin-ozkara-ile-bir-de-boyle-dusun.avif' },
      { title: samsunMeet, day: '2026-12-19', time: '19:30', venue: 'İlkadım Ömer Halisdemir Çok Amaçlı Salonu',
        category: 'Söyleşi', url: samsunMeetUrl,
        imageUrl: 'https://samsun.bel.tr/uploads/images/etkinlikler/saliha-erdim-ile-gonulden-gonule_1.avif' },
      { title: samsunMeet, day: '2026-12-23', time: '19:30', venue: '19 Mayıs Belediye Düğün Salonu',
        category: 'Söyleşi', url: samsunMeetUrl,
        imageUrl: 'https://samsun.bel.tr/uploads/images/etkinlikler/saliha-erdim-ile-gonulden-gonule_1.avif' },
    ],
  },
  {
    source: 'trabzon-culture-bulletin', sourceName: 'Trabzon Büyükşehir Belediyesi Aralık Kültür Programı',
    cityCode: '61', city: 'Trabzon', institutionName: 'Trabzon Büyükşehir Belediyesi', institutionUrl: 'https://www.trabzon.bel.tr/',
    url: 'https://www.trabzon.bel.tr/Web/Icerik/buyuksehir-den-yilin-son-ayinda-kultur-sanat-soleni',
    sessions: [
      { title: 'Hisar Kültür Sanat ve Musiki Derneği Konseri', day: '2026-12-14', time: '19:30', venue: trabzonVenue,
        category: 'Konser', ...trabzonAdmission },
      { title: 'Turgay Semercioğlu ile Spor Söyleşisi', day: '2026-12-15', time: '13:30', venue: trabzonVenue, category: 'Söyleşi' },
      { title: '90’lar Konseri', day: '2026-12-21', time: '19:30', venue: trabzonVenue, category: 'Konser' },
      { title: 'Karadeniz Folklor ve Müzik Eğitimi Gençlik Derneği Konseri', day: '2026-12-23', time: '19:30', venue: trabzonVenue,
        category: 'Konser', ...trabzonAdmission },
      { title: 'Kur’an ve Meteoroloji', day: '2026-12-24', time: '18:00', venue: trabzonVenue, category: 'Seminer' },
      { title: 'Trabzon Fotoğraf Yarışması Ödül Töreni', day: '2026-12-25', time: '14:00', venue: trabzonVenue, category: 'Ödül töreni' },
      { title: 'Renklerin Dili', day: '2026-12-25', time: '18:00', venue: trabzonVenue, category: 'Söyleşi' },
      { title: 'Nasreddin Hoca’dan Fıkralar', day: '2026-12-26', time: '13:00', venue: trabzonVenue,
        category: 'Çocuk tiyatrosu', ...trabzonAdmission },
      { title: 'Nasreddin Hoca’dan Fıkralar', day: '2026-12-26', time: '15:00', venue: trabzonVenue,
        category: 'Çocuk tiyatrosu', ...trabzonAdmission },
      { title: 'Gölge Dünyası', day: '2026-12-27', time: '13:00', venue: trabzonVenue,
        category: 'Çocuk tiyatrosu', ...trabzonAdmission },
      { title: 'Gölge Dünyası', day: '2026-12-27', time: '15:00', venue: trabzonVenue,
        category: 'Çocuk tiyatrosu', ...trabzonAdmission },
      { title: 'Taka Müzik ve Halk Oyunları Derneği Konseri', day: '2026-12-28', time: '19:30', venue: trabzonVenue,
        category: 'Konser', ...trabzonAdmission },
      { title: 'Trabzon Müzik Eğitimi Merkezi Derneği Konseri', day: '2026-12-30', time: '19:30', venue: trabzonVenue,
        category: 'Konser', ...trabzonAdmission },
    ],
  },
]
