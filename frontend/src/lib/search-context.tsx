import { createContext, useContext, useState, useEffect } from "react";
import type { ReactNode } from "react";

interface SearchCtx {
  query: string;
  debounced: string;
  resultCount: number | null;   // null = still loading; set by the active page
  setQuery: (q: string) => void;
  setResultCount: (n: number | null) => void;
}

const SearchContext = createContext<SearchCtx>({
  query: "",
  debounced: "",
  resultCount: null,
  setQuery: () => {},
  setResultCount: () => {},
});

export function SearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [resultCount, setResultCount] = useState<number | null>(null);

  // 300 ms debounce
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  // Reset result count whenever the typed query changes (new search started)
  useEffect(() => {
    setResultCount(null);
  }, [query]);

  return (
    <SearchContext.Provider value={{ query, debounced, resultCount, setQuery, setResultCount }}>
      {children}
    </SearchContext.Provider>
  );
}

export const useSearchContext = () => useContext(SearchContext);
