create index ix_events_published_category_date on events(category_id,starts_at,id) where status='published';
create index ix_metrics_event_date_type on event_metrics(event_id,occurred_at,metric_type);
create index ix_metrics_time on event_metrics(occurred_at,event_id,metric_type);
create index ix_metrics_exposure on event_metrics(exposure_id) where exposure_id is not null;
