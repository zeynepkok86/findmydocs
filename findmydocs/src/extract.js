import JSZip from 'jszip';
import { extractPdfOnServer } from './server';

export const isPdf = (name) => name.toLowerCase().endsWith('.pdf');

const decodeXmlEntities = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

export const extractDocxText = async (file) => {
  const bytes = await file.bytes();
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file('word/document.xml').async('string');

  const paragraphs = xml.split('</w:p>').map((p) => {
    const parts = [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(
      (m) => m[1]
    );
    return parts.join('');
  });

  return decodeXmlEntities(paragraphs.join('\n')).trim();
};

export const readText = async (file, serverUrl) => {
  const name = file.name.toLowerCase();
  if (name.endsWith('.docx')) {
    return extractDocxText(file);
  }
  if (isPdf(name)) {
    return extractPdfOnServer(file, serverUrl);
  }
  return file.text();
};