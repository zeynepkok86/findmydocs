import { EMBED_BATCH } from './config';

export const cleanServerUrl = (url) => url.trim().replace(/\/+$/, '');

const fetchWithTimeout = async (url, options = {}, ms = 20000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const postJson = async (url, body, ms) => {
  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    ms
  );
  if (!res.ok) {
    throw new Error('Sunucu hatası: ' + res.status);
  }
  return res.json();
};

export const checkServer = async (serverUrl) => {
  try {
    const res = await fetchWithTimeout(`${serverUrl}/health`, {}, 3000);
    return res.ok;
  } catch {
    return false;
  }
};

export const embedTexts = async (texts, serverUrl) => {
  const vectors = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH);
    const json = await postJson(`${serverUrl}/embed`, { texts: batch }, 60000);
    vectors.push(...json.vectors);
  }
  return vectors;
};

export const embedQuery = async (text, serverUrl) => {
  const json = await postJson(`${serverUrl}/embed`, { texts: [text] }, 8000);
  return json.vectors[0];
};

export const extractPdfOnServer = async (file, serverUrl) => {
  const data = await file.base64();
  const json = await postJson(
    `${serverUrl}/extract-base64`,
    { filename: file.name, data },
    60000
  );
  return json.text;
};

// Reading a full page takes a while on a computer without a GPU.
export const readImageText = async (data, serverUrl) => {
  const json = await postJson(`${serverUrl}/ocr`, { data }, 180000);
  return json.text;
};
