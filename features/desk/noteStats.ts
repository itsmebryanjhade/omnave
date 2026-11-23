/** Live numbers for the note footer. Reading time assumes about 225 words a minute. */
export function noteStats(markdown: string): { words: number; minutes: number; headings: number } {
  const words = (markdown.replace(/[#>*_`~\-|[\]()]/g, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu) ?? []).length;
  const headings = markdown.split(/\r?\n/).filter((line) => /^#{1,6}\s+\S/.test(line)).length;
  return { words, minutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / 225)), headings };
}
