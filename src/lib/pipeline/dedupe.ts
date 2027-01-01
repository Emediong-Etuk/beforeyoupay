import type { SourceRecord } from "../sn13/types";

const normalize = (record: SourceRecord) =>
  [record.title, record.text]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/^rt @\w+:\s*/, "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/@\w+/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Text used to recognise the same content again, in this search or in a later one. */
export const contentKey = normalize;

function shingles(text: string): Set<string> {
  const words = text.split(" ").filter(Boolean);
  const set = new Set<string>();
  for (let i = 0; i + 3 <= words.length; i++) set.add(words.slice(i, i + 3).join(" "));
  return set;
}

function similar(a: Set<string>, b: Set<string>): boolean {
  if (Math.min(a.size, b.size) < 4) return false;
  let shared = 0;
  for (const s of a) if (b.has(s)) shared++;
  return shared / (a.size + b.size - shared) >= 0.8;
}

export type Group<T> = { lead: T; duplicates: T[] };

/**
 * Groups reposts and near-copies, so that one complaint copied ten times is shown once.
 * The lead is the original where there is one, otherwise the earliest post.
 * Short texts ("never again") must be identical: two people can write the same few words.
 */
export function groupDuplicates<T extends { record: SourceRecord }>(items: T[]): Group<T>[] {
  const sorted = [...items].sort((a, b) => {
    if (a.record.isRepost !== b.record.isRepost) return a.record.isRepost ? 1 : -1;
    return (a.record.publishedAt ?? "9").localeCompare(b.record.publishedAt ?? "9") || a.record.externalId.localeCompare(b.record.externalId);
  });
  const groups: (Group<T> & { text: string; set: Set<string> })[] = [];
  for (const item of sorted) {
    const text = normalize(item.record);
    const set = shingles(text);
    const group = groups.find((g) => {
      if (text.length > 0 && g.text === text) {
        return text.split(" ").length >= 5 || item.record.isRepost || g.lead.record.authorHash === item.record.authorHash;
      }
      // Truncated reposts ("RT @a: the first half of the post…") are prefixes of the original.
      if (item.record.isRepost && text.length >= 40 && g.text.startsWith(text.slice(0, -12))) return true;
      return similar(g.set, set);
    });
    if (group) group.duplicates.push(item);
    else groups.push({ lead: item, duplicates: [], text, set });
  }
  return groups.map(({ lead, duplicates }) => ({ lead, duplicates }));
}
