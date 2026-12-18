import { Directory, File, Paths } from 'expo-file-system';

const originalsDir = new Directory(Paths.document, 'originals');

const ensureDir = () => {
  if (!originalsDir.exists) {
    originalsDir.create();
  }
};

export const saveOriginal = (file, docId) => {
  ensureDir();
  const ext = file.name.split('.').pop().toLowerCase();
  const dest = new File(originalsDir, `${docId}.${ext}`);
  if (dest.exists) {
    dest.delete();
  }
  file.copy(dest);
  return dest.uri;
};

export const hasOriginal = (uri) => {
  if (!uri) {
    return false;
  }
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
};

export const deleteOriginal = (uri) => {
  if (hasOriginal(uri)) {
    new File(uri).delete();
  }
};

export const deleteAllOriginals = () => {
  if (originalsDir.exists) {
    originalsDir.delete();
  }
};

export const originalsRootUri = () => Paths.document.uri;
