import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  flattenTracks,
  PORTFOLIO_DATA,
  PortfolioData,
  TrackItem,
} from '../data/catalog';

const DRAFT_STORAGE_KEY = 'hrld_portal_preview_draft';

function loadInitialPortfolio(): PortfolioData {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as PortfolioData;
    }
  } catch {
    // Ignore invalid stored draft
  }
  return PORTFOLIO_DATA;
}

interface PortfolioContextValue {
  data: PortfolioData;
  allTracks: TrackItem[];
  defaultTrack: TrackItem;
  hasDraft: boolean;
  setPreviewDraft: (next: PortfolioData) => void;
  clearPreviewDraft: () => void;
}

const PortfolioContext = createContext<PortfolioContextValue>({
  data: PORTFOLIO_DATA,
  allTracks: flattenTracks(PORTFOLIO_DATA),
  defaultTrack: flattenTracks(PORTFOLIO_DATA)[0],
  hasDraft: false,
  setPreviewDraft: () => {},
  clearPreviewDraft: () => {},
});

export const PortfolioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<PortfolioData>(() => loadInitialPortfolio());
  const [hasDraft, setHasDraft] = useState<boolean>(() => {
    try {
      return Boolean(window.sessionStorage.getItem(DRAFT_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const allTracks = useMemo(() => flattenTracks(data), [data]);
  const defaultTrack = allTracks[0] ?? flattenTracks(PORTFOLIO_DATA)[0];

  const setPreviewDraft = useCallback((next: PortfolioData) => {
    setData(next);
    setHasDraft(true);
    try {
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const clearPreviewDraft = useCallback(() => {
    setData(PORTFOLIO_DATA);
    setHasDraft(false);
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <PortfolioContext.Provider
      value={{
        data,
        allTracks,
        defaultTrack,
        hasDraft,
        setPreviewDraft,
        clearPreviewDraft,
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
};

export function usePortfolio(): PortfolioContextValue {
  return useContext(PortfolioContext);
}
