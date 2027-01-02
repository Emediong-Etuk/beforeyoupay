-- Links to X name the author: https://x.com/<username>/status/<id>. https://x.com/i/status/<id> opens the same post.
-- Reddit posts made on a profile name the author too, in the link and in the community.
create function pg_temp.without_usernames(t text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(regexp_replace(t,
    'https://(www\.|mobile\.)?(x|twitter)\.com/[^/"\s]+/status/(\d+)[^"\s\\]*', 'https://x.com/i/status/\3', 'g'),
    'https://[a-z.]*reddit\.com/(user|u|r/u_[^/"\s]+)/([^/"\s]+/)?comments/(\w+)[^"\s\\]*', 'https://www.reddit.com/comments/\3', 'gi'),
    '"community": ?"(r/)?u[_/][^"]*"', '"community":null', 'gi')
$$;

update source_records set url = pg_temp.without_usernames(url) where url is not null;
update source_records set community = null where community ~* '^(r/)?u[_/]';
update provider_cache set response = pg_temp.without_usernames(response::text)::jsonb;
update notification_events set finding = pg_temp.without_usernames(finding::text)::jsonb where finding is not null;

-- Reports keep the fingerprint promise: the hash and size are recomputed over the corrected text.
update reports set payload = pg_temp.without_usernames(payload) where payload <> pg_temp.without_usernames(payload);
update reports set
  payload_sha256 = encode(sha256(convert_to(payload, 'UTF8')), 'hex'),
  manifest = jsonb_set(jsonb_set(manifest,
    '{payload,sha256}', to_jsonb(encode(sha256(convert_to(payload, 'UTF8')), 'hex'))),
    '{payload,bytes}', to_jsonb(octet_length(convert_to(payload, 'UTF8'))))
where payload_sha256 <> encode(sha256(convert_to(payload, 'UTF8')), 'hex');
