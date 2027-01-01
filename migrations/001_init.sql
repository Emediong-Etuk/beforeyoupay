-- Accounts are anonymous: a random token in an httpOnly cookie, stored here only as an HMAC.
create table users (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table seller_entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null,
  normalized_name text not null,
  location text,
  product_context text,
  fingerprint text not null,
  created_at timestamptz not null default now(),
  unique (user_id, fingerprint)
);

create table seller_identifiers (
  id uuid primary key default gen_random_uuid(),
  seller_entity_id uuid not null references seller_entities(id) on delete cascade,
  kind text not null check (kind in ('handle', 'domain', 'profile_url')),
  value text not null,
  unique (seller_entity_id, kind, value)
);

create table searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  seller_entity_id uuid not null references seller_entities(id) on delete cascade,
  trigger text not null default 'user' check (trigger in ('user', 'monitor')),
  window_days int not null,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  stage text not null default 'preparing'
    check (stage in ('preparing', 'querying', 'reviewing', 'grouping', 'reporting', 'done')),
  queries_total int not null default 0,
  queries_done int not null default 0,
  error_code text,
  processing jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index searches_user_idx on searches (user_id, created_at desc);
create index searches_entity_idx on searches (seller_entity_id, created_at desc);
create index searches_created_idx on searches (created_at);

-- One row per planned SN13 query: the audit trail for a search.
create table provider_requests (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references searches(id) on delete cascade,
  seq int not null,
  provider text not null default 'sn13',
  source text not null check (source in ('x', 'reddit')),
  intent text not null check (intent in ('broad', 'problem', 'positive', 'neutral')),
  keywords text[] not null,
  keyword_mode text not null,
  start_date timestamptz not null,
  end_date timestamptz not null,
  record_limit int not null,
  status text not null check (status in ('success', 'error')),
  cache_hit boolean not null default false,
  attempts int not null default 1,
  http_status int,
  provider_request_id text,
  result_count int not null default 0,
  rejected_count int not null default 0,
  latency_ms int not null default 0,
  response_sha256 text,
  response_meta jsonb,
  error_code text,
  requested_at timestamptz not null,
  completed_at timestamptz not null,
  unique (search_id, seq)
);
create index provider_requests_time_idx on provider_requests (requested_at);

-- Public posts, reduced to what a report shows. Author handles are kept only as an HMAC.
create table source_records (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('x', 'reddit')),
  external_id text not null,
  url text,
  published_at timestamptz,
  excerpt text not null,
  community text,
  engagement jsonb not null default '{}',
  author_hash text,
  content_sha256 text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (platform, external_id)
);
create index source_records_seen_idx on source_records (last_seen_at);

create table reports (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null unique references searches(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  shared boolean not null default false,
  -- Canonical JSON text. The SHA-256 is computed over exactly these bytes.
  payload text not null,
  payload_sha256 text not null,
  logic_version text not null,
  manifest jsonb not null,
  generated_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index reports_user_idx on reports (user_id, created_at desc);

create table findings (
  id uuid primary key,
  report_id uuid not null references reports(id) on delete cascade,
  source_record_id uuid not null references source_records(id),
  match_status text not null check (match_status in ('confirmed', 'likely', 'possible', 'uncertain')),
  match_reasons jsonb not null,
  needs_review boolean not null,
  signal text not null check (signal in ('problem', 'positive', 'mixed', 'neutral')),
  from_seller boolean not null default false,
  query_seqs int[] not null,
  duplicate_count int not null default 0,
  relevance int not null,
  created_at timestamptz not null default now(),
  unique (report_id, source_record_id)
);
create index findings_record_idx on findings (source_record_id);

create table finding_categories (
  finding_id uuid not null references findings(id) on delete cascade,
  category text not null check (category in
    ('delivery', 'refund_payment', 'product_quality', 'impersonation', 'positive_experience', 'other')),
  evidence text,
  primary key (finding_id, category)
);

create table watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  seller_entity_id uuid not null references seller_entities(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, seller_entity_id)
);

create table notification_preferences (
  watchlist_id uuid primary key references watchlists(id) on delete cascade,
  monitoring_enabled boolean not null default false,
  opted_in_at timestamptz,
  last_checked_at timestamptz,
  last_search_id uuid references searches(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index notification_due_idx on notification_preferences (last_checked_at) where monitoring_enabled;

-- What a watchlist item has already been told about. 'baseline' rows are posts known at opt-in.
create table notification_events (
  id uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references watchlists(id) on delete cascade,
  kind text not null check (kind in ('baseline', 'alert')),
  content_sha256 text not null,
  finding jsonb,
  report_id uuid references reports(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (watchlist_id, content_sha256)
);

create table match_feedback (
  id uuid primary key default gen_random_uuid(),
  finding_id uuid not null references findings(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  verdict text not null check (verdict in ('same_seller', 'different_seller', 'misread')),
  note text,
  created_at timestamptz not null default now(),
  unique (finding_id, user_id)
);

-- Sanitised provider responses, shared between searches until they expire.
create table provider_cache (
  cache_key text primary key,
  response jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index provider_cache_expiry_idx on provider_cache (expires_at);

create table rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (bucket, window_start)
);
