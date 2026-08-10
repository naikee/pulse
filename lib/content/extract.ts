/**
 * Content analysis — hashtag and mention extraction used at post creation time
 * (and, later, search/trends indexing).
 */

const HASHTAG_RE = /(^|\s)#([a-zA-Z0-9_]{1,50})/g;
const MENTION_RE = /(^|\s)@([a-zA-Z0-9_]{1,30})/g;
const URL_RE = /https?:\/\/[^\s]+/g;

/** Unique, lowercased hashtag names (no `#`). */
export function extractHashtags(content: string): string[] {
  const tags = new Set<string>();
  for (const match of content.matchAll(HASHTAG_RE)) {
    tags.add(match[2]!.toLowerCase());
  }
  return [...tags];
}

/** Unique, lowercased usernames (no `@`). */
export function extractMentions(content: string): string[] {
  const mentions = new Set<string>();
  for (const match of content.matchAll(MENTION_RE)) {
    mentions.add(match[2]!.toLowerCase());
  }
  return [...mentions];
}

/** Unique URLs found in the content. */
export function extractUrls(content: string): string[] {
  return [...new Set(content.match(URL_RE) ?? [])];
}
