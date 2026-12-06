/**
 * Task list helpers. Memos stores to-dos as GFM task items inside the
 * Markdown content, so checking one off means rewriting that line.
 */
const TASK = /^(\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\])/;

/** Flip the n-th task checkbox (0-based, document order, ignoring fenced code). */
export function toggleTask(content: string, index: number): string {
  const lines = content.split("\n");
  let inFence = false;
  let n = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) inFence = !inFence;
    if (inFence) continue;
    const m = lines[i].match(TASK);
    if (!m) continue;
    if (n === index) {
      const next = m[2] === " " ? "x" : " ";
      lines[i] = lines[i].replace(TASK, `$1${next}$3`);
      return lines.join("\n");
    }
    n++;
  }
  return content;
}

export function taskProgress(content: string) {
  let done = 0;
  let total = 0;
  let inFence = false;
  for (const line of content.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = line.match(TASK);
    if (m) {
      total++;
      if (m[2] !== " ") done++;
    }
  }
  return { done, total };
}
