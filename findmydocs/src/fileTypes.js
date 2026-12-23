export const NOTE_PREFIX = 'note:';

export const FILE_TYPES = ['PDF', 'DOCX', 'TXT', 'NOT'];

const TYPE_COLORS = { PDF: '#d93025', DOCX: '#1a73e8', TXT: '#5f6368', NOT: '#188038' };

export const isNote = (doc) => doc.path.startsWith(NOTE_PREFIX);

export const documentType = (doc) =>
  isNote(doc) ? 'NOT' : doc.name.split('.').pop().toUpperCase();

export const typeColor = (type) => TYPE_COLORS[type] ?? '#5f6368';

export const displayPath = (doc) => (isNote(doc) ? 'Uygulama içi not' : doc.path);
