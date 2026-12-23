export const FILE_TYPES = ['PDF', 'DOCX', 'TXT'];

const TYPE_COLORS = { PDF: '#d93025', DOCX: '#1a73e8', TXT: '#5f6368' };

export const fileType = (name) => name.split('.').pop().toUpperCase();

export const typeColor = (type) => TYPE_COLORS[type] ?? '#5f6368';
