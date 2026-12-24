import { useEffect, useRef, useState } from 'react';
import { useApp } from './AppContext';
import { SEARCH_DELAY_MS } from './config';
import { search } from './search';

const EMPTY = { rows: [], query: '', note: '' };

// Searches shortly after the user stops typing and ignores answers that arrive late.
export const useSearch = (query) => {
  const { serverUrl, dataVersion } = useApp();
  const [result, setResult] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    const trimmed = query.trim();

    if (!trimmed) {
      setResult(EMPTY);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      const { rows, note } = await search(trimmed, serverUrl);
      if (id === requestId.current) {
        setResult({ rows, note, query: trimmed });
        setLoading(false);
      }
    }, SEARCH_DELAY_MS);

    return () => clearTimeout(timer);
  }, [query, serverUrl, dataVersion]);

  return { ...result, loading };
};
