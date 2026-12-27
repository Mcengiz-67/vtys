# İlişkisel model

~~~mermaid
erDiagram
  users ||--|| user_profiles : owns
  users ||--o{ refresh_sessions : opens
  cities ||--o{ districts : contains
  cities o|--o{ user_profiles : selected_city
  districts o|--o{ user_profiles : selected_district
  users ||--o{ user_interests : chooses
  interests ||--o{ user_interests : selected
  users ||--o{ user_categories : prefers
  categories ||--o{ user_categories : selected
  users ||--o{ user_availability : declares
  users ||--o{ goals : sets
  goals ||--o{ goal_categories : targets
  categories ||--o{ goal_categories : supports
  cities ||--o{ institutions : hosts
  users o|--o{ institutions : verifies
  institutions ||--o{ institution_application_hosts : allowlists
  institutions ||--o{ institution_members : assigns
  users ||--o{ institution_members : joins
  districts ||--o{ venues : locates
  venues ||--o{ venue_hours : opens
  institutions ||--o{ events : publishes
  categories ||--o{ events : classifies
  cities ||--o{ events : locates
  districts o|--o{ events : narrows
  venues o|--o{ events : hosts
  events ||--o{ event_interests : tagged
  interests ||--o{ event_interests : describes
  events ||--o{ event_requirements : requires
  events ||--o{ event_documents : requests
  users ||--o{ favorites : saves
  events ||--o{ favorites : saved
  users ||--o{ institution_follows : follows
  institutions ||--o{ institution_follows : followed
  users ||--o{ calendar_entries : schedules
  events ||--o{ calendar_entries : scheduled
  users ||--o{ attendance_history : reports_attendance
  events ||--o{ attendance_history : attended
  users ||--o{ document_checklists : checks
  event_documents ||--o{ document_checklists : checked
  users ||--o{ requirement_checklists : checks
  event_requirements ||--o{ requirement_checklists : checked
  users ||--o{ shared_groups : owns
  users ||--o{ shared_group_members : joins
  shared_groups ||--o{ shared_group_members : includes
  shared_groups ||--o{ group_invites : invites
  users o|--o{ group_invites : accepts
  venues ||--o{ places : contains
  categories ||--o{ places : classifies
  users ||--o{ plans : owns
  shared_groups o|--o{ plans : shares
  plans ||--o{ plan_items : contains
  events o|--o{ plan_items : selected_event
  places o|--o{ plan_items : selected_place
  users ||--o{ notifications : receives
  events o|--o{ notifications : concerns_event
  institutions o|--o{ notifications : concerns_institution
  events ||--o{ outbox_events : emits
  events ||--o{ event_reports : reported
  users ||--o{ event_reports : submits
  users o|--o{ event_reports : reviews
  events ||--o{ event_metrics : measures
  event_metrics o|--o{ event_metrics : exposure
  provider_cache {
    text provider PK
    text cache_key PK
    jsonb response
  }
~~~

İlan yalnızca kurum ve kategori anahtarlarını taşır. Kurum adı kurumda, kategori adı kategoride düzenlenir. Yaş bandı profilin niteliğidir. Kullanıcı, ilgi ve kategori tercihleri ile grup üyelikleri bileşik anahtarlı köprülerde tutulur. İlçe bilgisi varsa şehir ve ilçe birlikte doğrulanır. Mekân seçildiyse ilçesi ilan ilçesiyle eşleşir. Plan öğesinde bir etkinlik veya ziyaret noktası vardır. Ücret, sürüm, tarih ve ulaşım verisinin plan içindeki anlık kaydı geçmişte kaydedilen kararın yeniden gösterilmesini sağlar. Sağlayıcı önbelleği ve outbox yükü JSONB kullanır. Çekirdek geçmiş ilişkilerini korumak için arşivleme ve askıya alma uygulanır.
