import { documentType } from './fileTypes';

export const SORT_OPTIONS = [
  { key: 'newest', label: 'En yeni' },
  { key: 'oldest', label: 'En eski' },
  { key: 'name', label: 'A–Z' },
];

const COMPARATORS = {
  newest: (a, b) => (b.mtime ?? 0) - (a.mtime ?? 0),
  oldest: (a, b) => (a.mtime ?? 0) - (b.mtime ?? 0),
  name: (a, b) => a.name.localeCompare(b.name, 'tr'),
};

// Choices of the same kind widen the list, tags and types together narrow it.
export const filterAndSort = (docs, { tagIds, types, sort, tagsByDoc }) =>
  docs
    .filter(
      (doc) =>
        (types.length === 0 || types.includes(documentType(doc))) &&
        (tagIds.length === 0 ||
          (tagsByDoc.get(doc.id) ?? []).some((t) => tagIds.includes(t.id)))
    )
    .sort(COMPARATORS[sort]);

// Some platforms report seconds, others milliseconds.
export const formatDate = (mtime) => {
  if (!mtime) {
    return '';
  }
  const date = new Date(mtime < 1e11 ? mtime * 1000 : mtime);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
};
