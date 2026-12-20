import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Music2,
  RefreshCw,
  Send,
  Sparkles,
  UserCheck,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';
import { PortfolioData } from '../data/catalog';
import {
  FILE_LIMITS,
  formatBytes,
  validatePortfolioLimits,
} from '../data/portalLimits';
import { PortalMode } from './portal/PortalPrimitives';
import { TracksAndReleasesTab } from './portal/TracksAndReleasesTab';
import { GalleryAndStickersTab, LiveAndMvsTab } from './portal/MediaAndVisualsTabs';
import {
  BookingAndFooterTab,
  HeroAndMarqueeTab,
  StoryAndLinksTab,
} from './portal/SiteAndBookingTabs';

type PortalTab = 'tracks' | 'videos' | 'gallery' | 'hero' | 'story' | 'booking';

const PORTAL_TABS: Array<{ id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'tracks', label: 'Tracks & Releases', icon: Music2 },
  { id: 'videos', label: 'Live & MVs', icon: Film },
  { id: 'gallery', label: 'Gallery & Stickers', icon: ImageIcon },
  { id: 'hero', label: 'Hero & Marquee', icon: Sparkles },
  { id: 'story', label: 'Story & Links', icon: UserCheck },
  { id: 'booking', label: 'Booking & Footer', icon: Mail },
];

const PortalVideoBackdrop: React.FC<{ emphasis?: 'login' | 'editor' }> = ({
  emphasis = 'editor',
}) => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0C0E]">
    <video
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      poster="/Artist/13.jpg"
      src="/Artist/Artist%20Video%203.mp4"
      className={`h-full w-full object-cover ${
        emphasis === 'login'
          ? 'opacity-45 grayscale-[35%] contrast-115'
          : 'opacity-28 grayscale-[50%] contrast-115'
      }`}
    />
    <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(13,79,43,0.34),transparent_65%)]" />
    <div
      className={`absolute inset-0 ${
        emphasis === 'login'
          ? 'bg-gradient-to-b from-[#0B0C0E]/75 via-[#0B0C0E]/55 to-[#0B0C0E]/90'
          : 'bg-gradient-to-b from-[#0B0C0E]/85 via-[#0B0C0E]/75 to-[#0B0C0E]/95'
      }`}
    />
  </div>
);

export const ArtistPortalPage: React.FC<{ onExitPortal: () => void }> = ({ onExitPortal }) => {
  const { data, hasDraft, setPreviewDraft, clearPreviewDraft } = usePortfolio();

  const [draft, setDraft] = useState<PortfolioData>(() => structuredClone(data));
  const [activeTab, setActiveTab] = useState<PortalTab>('tracks');
  const [authChecking, setAuthChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [mode, setMode] = useState<PortalMode>('vercel');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );

  const syncFromServer = useCallback(async (forceReplace: boolean) => {
    setSyncBusy(true);
    try {
      const res = await fetch('/api/portal-publish', { cache: 'no-store' });
      const json = (await res.json()) as {
        ok?: boolean;
        portfolio?: PortfolioData;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.portfolio) {
        if (forceReplace) {
          setStatusBanner({
            type: 'error',
            text: json.error || 'Could not pull latest portfolio.json from GitHub.',
          });
        }
        return;
      }

      if (forceReplace || !hasDraft) {
        setDraft(json.portfolio);
        if (forceReplace) {
          clearPreviewDraft();
          setStatusBanner({
            type: 'ok',
            text: 'Synced latest portfolio.json from GitHub.',
          });
        }
      }
    } catch (err) {
      if (forceReplace) {
        setStatusBanner({
          type: 'error',
          text: (err as Error).message || 'Sync request failed.',
        });
      }
    } finally {
      setSyncBusy(false);
    }
  }, [hasDraft, clearPreviewDraft]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/portal-auth', { cache: 'no-store' });
        const json = (await res.json()) as {
          authenticated?: boolean;
          configured?: boolean;
          mode?: PortalMode;
        };
        if (!active) return;
        const authed = Boolean(json.authenticated);
        setAuthenticated(authed);
        setAuthConfigured(json.configured !== false);
        setMode(json.mode === 'local-dev' ? 'local-dev' : 'vercel');
        if (authed) {
          void syncFromServer(false);
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [syncFromServer]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginBusy || !password.trim()) return;
    setLoginBusy(true);
    setStatusBanner(null);

    try {
      const res = await fetch('/api/portal-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
        mode?: PortalMode;
      };
      if (!res.ok || !json.authenticated) {
        throw new Error(json.error || 'Incorrect password');
      }
      setAuthenticated(true);
      setMode(json.mode === 'local-dev' ? 'local-dev' : 'vercel');
      setPassword('');
      void syncFromServer(false);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: (err as Error).message || 'Sign in failed',
      });
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/portal-auth', { method: 'DELETE' }).catch(() => {});
    setAuthenticated(false);
    setStatusBanner(null);
  };

  const handlePreviewDraft = () => {
    setPreviewDraft(draft);
    onExitPortal();
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2) + '\n'], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const payloadBytes = useMemo(
    () => new TextEncoder().encode(JSON.stringify(draft, null, 2) + '\n').length,
    [draft]
  );
  const limitReport = useMemo(
    () => validatePortfolioLimits(draft, payloadBytes),
    [draft, payloadBytes]
  );

  const handlePublish = async () => {
    if (publishing) return;
    if (limitReport.errors.length > 0) {
      setStatusBanner({ type: 'error', text: limitReport.errors[0] });
      return;
    }
    setPublishing(true);
    setStatusBanner(null);

    try {
      const res = await fetch('/api/portal-publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portfolio: draft,
          message: `Update HRLD Vicada portfolio via Artist Portal (${new Date().toLocaleDateString('en-US')})`,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; mode?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Publish failed');

      clearPreviewDraft();
      setStatusBanner({
        type: 'ok',
        text:
          json.mode === 'local-dev'
            ? 'Saved to src/data/portfolio.json locally.'
            : 'Published to GitHub! Vercel is rebuilding the live portfolio (~30-60s).',
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: (err as Error).message || 'Could not publish changes.',
      });
    } finally {
      setPublishing(false);
    }
  };

  if (authChecking) {
    return (
      <div className="relative flex min-h-svh items-center justify-center bg-[#0B0C0E] px-6 text-[#F4F3EF]">
        <PortalVideoBackdrop emphasis="login" />
        <div className="relative z-10 flex items-center gap-3 font-mono-tech text-xs tracking-[0.2em] text-[#FACC15] uppercase">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Checking Portal Session...</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="relative flex min-h-svh items-center justify-center bg-[#0B0C0E] px-4 py-16 text-[#F4F3EF]">
        <PortalVideoBackdrop emphasis="login" />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#12161C]/88 p-8 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={onExitPortal}
              className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] tracking-[0.14em] text-white/65 uppercase hover:text-[#FACC15] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Site</span>
            </button>
          </div>

          <h1 className="mt-8 font-poster text-4xl tracking-wide text-[#F4F3EF]">
            HRLD VICADA <span className="text-[#FACC15]">PORTAL</span>
          </h1>
          <p className="mt-2 text-sm text-white/70">
            Sign in to add tracks, upload visuals, edit copy, and publish updates live to GitHub &amp; Vercel.
          </p>

          {!authConfigured && (
            <p className="mt-4 rounded-xl border border-red-400/35 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-200">
              PORTAL_PASSWORD and PORTAL_SECRET must both be set in Vercel Environment Variables.
            </p>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <label className="block space-y-1.5">
              <span className="block font-mono-tech text-[10px] font-bold tracking-[0.16em] text-white/65 uppercase">
                Portal Password
              </span>
              <input
                type="password"
                autoFocus
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'local-dev' ? 'Default local password: hrld-dev' : 'Enter password'}
                className="w-full rounded-xl border border-white/15 bg-[#0B0C0E] px-4 py-3 text-sm text-[#F4F3EF] placeholder:text-white/30 focus:border-[#FACC15] focus:outline-none"
              />
            </label>

            {statusBanner?.type === 'error' && (
              <div className="flex items-center gap-2 rounded-xl border border-red-400/35 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{statusBanner.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy || !authConfigured}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FACC15] px-6 py-3 font-mono-tech text-xs font-bold tracking-wider text-[#0B0C0E] uppercase hover:bg-[#fde047] disabled:opacity-50 cursor-pointer"
            >
              {loginBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              <span>{loginBusy ? 'Signing In...' : 'Enter Artist Portal'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-svh bg-[#0B0C0E] text-[#F4F3EF] pb-32 sm:pb-28">
      <PortalVideoBackdrop emphasis="editor" />
      {/* Top Sticky Action Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0C0E]/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitPortal}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#12161C] px-3.5 py-2 font-mono-tech text-[11px] font-bold tracking-wider text-white/80 hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Site</span>
            </button>
            <div>
              <h1 className="font-poster text-xl sm:text-2xl tracking-wide text-[#F4F3EF]">
                HRLD VICADA <span className="text-[#FACC15]">ADMIN PORTAL</span>
              </h1>
              <p className="font-mono-tech text-[10px] tracking-[0.14em] text-white/45 uppercase">
                {mode === 'local-dev' ? 'LOCAL MODE' : 'LIVE CLOUD PORTAL'}
                {' · '}
                {formatBytes(payloadBytes)} / {formatBytes(FILE_LIMITS.portfolioJsonMaxBytes)} JSON
                {hasDraft ? ' · DRAFT PREVIEW ACTIVE' : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncBusy}
              onClick={() => void syncFromServer(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#12161C] px-3.5 py-2 font-mono-tech text-[11px] font-bold text-white/80 hover:border-[#22C55E] hover:text-[#FACC15] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
              <span>Sync GitHub</span>
            </button>

            <button
              type="button"
              onClick={handlePreviewDraft}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/45 bg-[#0D4F2B]/65 px-4 py-2 font-mono-tech text-[11px] font-bold text-[#FACC15] hover:bg-[#0D4F2B] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview Draft</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              title="Download a local portfolio.json backup"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#12161C] px-3.5 py-2 font-mono-tech text-[11px] font-bold text-white/80 hover:border-white/40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Save Backup</span>
            </button>

            <button
              type="button"
              disabled={publishing || limitReport.errors.length > 0}
              onClick={() => void handlePublish()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-5 py-2 font-mono-tech text-[11px] font-bold tracking-wider text-[#0B0C0E] uppercase hover:bg-[#fde047] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {publishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{publishing ? 'Publishing...' : 'Publish Live'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out of portal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#12161C] text-white/70 hover:border-red-400/50 hover:text-red-300 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8 pt-6 space-y-6">
        {limitReport.errors.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-400/40 bg-red-950/45 px-4 py-3 text-sm text-red-200"
          >
            <AlertCircle className="h-4 w-4 text-red-300 shrink-0 mt-0.5" />
            <span>{limitReport.errors[0]}</span>
          </div>
        )}

        {limitReport.errors.length === 0 && limitReport.warnings.length > 0 && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-[#FACC15]/35 bg-[#FACC15]/10 px-4 py-3 text-xs text-[#FACC15]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{limitReport.warnings.join(' ')}</span>
          </div>
        )}

        {statusBanner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
              statusBanner.type === 'ok'
                ? 'border-[#22C55E]/45 bg-[#0D4F2B]/40 text-[#F4F3EF]'
                : 'border-red-400/40 bg-red-950/40 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {statusBanner.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 text-[#FACC15] shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 text-red-300 shrink-0" />
              )}
              <span>{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="font-mono-tech text-[11px] uppercase text-white/60 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'tracks' && (
          <TracksAndReleasesTab
            draft={draft}
            mode={mode}
            onChange={setDraft}
            onError={(text) => setStatusBanner({ type: 'error', text })}
          />
        )}

        {activeTab === 'videos' && (
          <LiveAndMvsTab
            draft={draft}
            mode={mode}
            onChange={setDraft}
            onError={(text) => setStatusBanner({ type: 'error', text })}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryAndStickersTab
            draft={draft}
            mode={mode}
            onChange={setDraft}
            onError={(text) => setStatusBanner({ type: 'error', text })}
          />
        )}

        {activeTab === 'hero' && (
          <HeroAndMarqueeTab
            draft={draft}
            mode={mode}
            onChange={setDraft}
            onError={(text) => setStatusBanner({ type: 'error', text })}
          />
        )}

        {activeTab === 'story' && (
          <StoryAndLinksTab
            draft={draft}
            mode={mode}
            onChange={setDraft}
            onError={(text) => setStatusBanner({ type: 'error', text })}
          />
        )}

        {activeTab === 'booking' && (
          <BookingAndFooterTab
            draft={draft}
            mode={mode}
            onChange={setDraft}
            onError={(text) => setStatusBanner({ type: 'error', text })}
          />
        )}
      </main>

      {/* Bottom Sticky Section Switcher Footer */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0B0C0E]/88 backdrop-blur-xl">
        <nav
          aria-label="Portal sections"
          className="mx-auto flex max-w-7xl items-center justify-start sm:justify-center gap-2 overflow-x-auto px-4 py-3 sm:px-8"
        >
          {PORTAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-bold'
                    : 'border border-white/12 bg-[#12161C] text-white/75 hover:border-white/30 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </footer>
    </div>
  );
};
