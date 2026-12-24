import { parse } from 'yaml';

export interface ParsedDoc {
  data: Record<string, unknown>;
  /** The frontmatter block exactly as written, through the blank lines after it; '' when there is none. */
  header: string;
  body: string;
}

const BLOCK = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:(?:\r?\n)+|$)/;

export function parseFrontmatter(raw: string): ParsedDoc {
  const none: ParsedDoc = { data: {}, header: '', body: raw };
  const block = BLOCK.exec(raw);
  if (!block) return none;
  let data: unknown;
  try {
    data = parse(block[1]!);
  } catch {
    return none; // not YAML: show it as written
  }
  // Text or a heading between two horizontal rules parses as a string or nothing, not as a mapping.
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return none;
  return { data: data as Record<string, unknown>, header: block[0], body: raw.slice(block[0].length) };
}

export function reattachFrontmatter(header: string, body: string): string {
  if (!header) return body;
  const merged = (header.endsWith('\n') ? header : header + '\n') + body;
  return merged.endsWith('\n') ? merged : merged + '\n';
}
