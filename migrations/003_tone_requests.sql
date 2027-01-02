-- One row per request to Chutes (Bittensor subnet 64), which reads the tone of posts. No post text is stored here.
create table tone_requests (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references searches(id) on delete cascade,
  seq int not null,
  model text,
  posts int not null,
  accepted int not null,
  status text not null check (status in ('success', 'error')),
  error_code text,
  latency_ms int not null,
  provider_request_id text,
  response_sha256 text,
  requested_at timestamptz not null,
  unique (search_id, seq)
);
create index tone_requests_time_idx on tone_requests (requested_at);
