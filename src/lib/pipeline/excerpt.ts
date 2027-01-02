const MAX = 600;

/** Removes contact and account details that a post may contain about private people. */
export function redactPersonal(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g, "[email removed]")
    .replace(/(?<![\w/.-])#?\+?\d(?:[\s().-]?\d){8,15}(?![\w/-])/g, "[number removed]");
}

/** Usernames in a post usually belong to other customers. Only the seller's and lookalikes of it are kept. */
export function hideUsernames(text: string, keep: (handle: string) => boolean): string {
  return text.replace(/(?<![\w.])@(\w[\w.]{0,48}\w)|(?<![\w/])\/?u\/([\w-]{3,20})/g, (whole, x?: string, reddit?: string) =>
    keep((x ?? reddit ?? "").toLowerCase()) ? whole : "[username hidden]");
}

/** Keeps the start of the post, or the part around the matched words when they come later. */
export function makeExcerpt(title: string | null, text: string, around: (string | null)[], keep: (handle: string) => boolean = () => false): { text: string; truncated: boolean } {
  const full = hideUsernames(redactPersonal([title, text].filter(Boolean).join("\n\n")), keep);
  if (full.length <= MAX) return { text: full, truncated: false };
  const lower = full.toLowerCase();
  const at = around
    .map((needle) => (needle ? lower.indexOf(needle.toLowerCase()) : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => b - a)[0] ?? 0;
  const start = at < MAX - 150 ? 0 : Math.min(at - 250, full.length - MAX);
  let slice = full.slice(start, start + MAX);
  if (start > 0) slice = `…${slice.replace(/^\S*\s/, "")}`;
  if (start + MAX < full.length) slice = `${slice.replace(/\s\S*$/, "")}…`;
  return { text: slice, truncated: true };
}
