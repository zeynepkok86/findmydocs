import { CHUNK_MAX_LEN } from './config';

export const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase();

export const chunkText = (text, maxLen = CHUNK_MAX_LEN) => {
  const pieces = [];
  for (const line of text.split('\n')) {
    const clean = line.trim();
    if (!clean) {
      continue;
    }
    if (clean.length <= maxLen) {
      pieces.push(clean);
      continue;
    }
    let current = '';
    for (const word of clean.split(' ')) {
      if (current && current.length + word.length + 1 > maxLen) {
        pieces.push(current);
        current = word;
      } else {
        current = current ? current + ' ' + word : word;
      }
    }
    if (current) {
      pieces.push(current);
    }
  }

  const chunks = [];
  let current = '';
  for (const piece of pieces) {
    if (current && current.length + piece.length + 1 > maxLen) {
      chunks.push(current);
      current = piece;
    } else {
      current = current ? current + ' ' + piece : piece;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks;
};