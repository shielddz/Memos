/** Matches `#tag` the way Memos does: after a line start, space or bracket. */
export const TAG_RE = /(^|[\s(（])#([\p{L}\p{N}_\-/]+)/gu;

export function tagsIn(content: string): Set<string> {
  const out = new Set<string>();
  for (const m of content.matchAll(TAG_RE)) out.add(m[2].toLowerCase());
  return out;
}

/**
 * Adds `#tag` at the bottom of the memo: on the last line when that line is
 * already only tags, otherwise on a new line after a blank one.
 */
export function appendTag(content: string, tag: string): string {
  const body = content.replace(/\s+$/, "");
  if (!body) return `#${tag} `;
  const lastLine = body.slice(body.lastIndexOf("\n") + 1);
  if (/^(#[\p{L}\p{N}_\-/]+\s*)+$/u.test(lastLine.trim())) return `${body} #${tag} `;
  return `${body}\n\n#${tag} `;
}
