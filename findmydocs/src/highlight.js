import { normalize } from './text';

const isWordChar = (ch) => /[a-z0-9]/.test(ch);

const normalizeWithMap = (text) => {
  let norm = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    const piece = normalize(text[i]);
    for (let j = 0; j < piece.length; j++) {
      norm += piece[j];
      map.push(i);
    }
  }
  return { norm, map };
};

export const findMatches = (text, tokens) => {
  if (!text || tokens.length === 0) {
    return [];
  }

  const { norm, map } = normalizeWithMap(text);
  const ranges = [];

  for (const token of tokens) {
    let from = 0;
    while (true) {
      const i = norm.indexOf(token, from);
      if (i === -1) {
        break;
      }
      if (i === 0 || !isWordChar(norm[i - 1])) {
        let end = i + token.length;
        while (end < norm.length && isWordChar(norm[end])) {
          end++;
        }
        ranges.push([map[i], map[end - 1] + 1]);
      }
      from = i + 1;
    }
  }

  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push([...range]);
    }
  }
  return merged;
};

export const splitByMatches = (text, ranges) => {
  const parts = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) {
      parts.push({ text: text.slice(cursor, start), match: false });
    }
    parts.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), match: false });
  }
  return parts;
};

const collapseSpaces = (text) => text.replace(/\s+/g, ' ').trim();

export const makeExcerpt = (text, tokens, before = 60, maxLen = 400) => {
  const ranges = findMatches(text, tokens);
  if (ranges.length === 0) {
    return collapseSpaces(text.slice(0, maxLen));
  }

  const firstMatch = ranges[0][0];
  let start = Math.max(0, firstMatch - before);
  if (start > 0) {
    const space = text.indexOf(' ', start);
    if (space !== -1 && space < firstMatch) {
      start = space + 1;
    }
  }

  const excerpt = collapseSpaces(text.slice(start, start + maxLen));
  return start > 0 ? '…' + excerpt : excerpt;
};

export const findTargetParagraph = (paragraphs, tokens, snippet) => {
  if (snippet) {
    const index = paragraphs.findIndex((p) => {
      const head = p.trim().slice(0, 40);
      return head.length >= 5 && snippet.startsWith(head);
    });
    if (index !== -1) {
      return index;
    }
  }

  if (tokens.length > 0) {
    return paragraphs.findIndex((p) => findMatches(p, tokens).length > 0);
  }

  return -1;
};
