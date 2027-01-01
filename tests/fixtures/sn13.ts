// TEST FIXTURES. Invented posts about an invented shop, in the response shapes documented in docs/SN13_INTEGRATION.md.
// Never served by the application.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

export const xRow = (id: string, text: string, extra: { days?: number; username?: string; likes?: number; retweet?: boolean } = {}) => ({
  text, datetime: daysAgo(extra.days ?? 5), uri: `https://x.com/${extra.username ?? `user${id}`}/status/${id}`, source: "X",
  tweet: { id, like_count: extra.likes ?? 1.0, retweet_count: 0.0, reply_count: 2.0, view_count: 90.0, quote_count: 0.0, is_retweet: extra.retweet ?? false, language: "en", hashtags: [] },
  user: { username: extra.username ?? `user${id}`, id: `9${id}`, display_name: "Fixture", followers_count: 10.0 },
  content_size_bytes: 900.0, label: null,
});
export const redditRow = (id: string, title: string, body: string, extra: { days?: number; community?: string } = {}) => ({
  id: `t3_${id}`, url: `https://www.reddit.com/r/test/comments/${id}/post/`, uri: `https://www.reddit.com/r/test/comments/${id}/post/`,
  datetime: daysAgo(extra.days ?? 20), createdAt: daysAgo(extra.days ?? 20), source: "REDDIT", dataType: "post", title, body,
  communityName: extra.community ?? "r/test", username: `redditor_${id}`, score: 12.0, num_comments: 4.0, upvote_ratio: 0.9, is_nsfw: false, media: null, parentId: null,
});
export const ok = (data: unknown[]) => ({ status: "success", data, meta: { miners_queried: 5.0, miners_responded: 5.0, items_returned: data.length, api_version: "1.0" } });
export const empty = () => ({ status: "success", data: [], meta: { no_data_available: true, miners_queried: 5.0 } });
