import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronRight,
  Shuffle,
  Volume2,
} from 'lucide-react';
import { TrackItem } from '../data/artistData';
import { useAudioEngine } from '../context/AudioEngineContext';
import { Hrld3DVibeStage } from './Hrld3DVibeStage';

export type ReleaseTab = 'ALBUM' | 'SINGLE';
type IpodScreenMode = 'nowPlaying' | 'tracklist' | 'menu';
type IpodFolder = 'ALBUM' | 'SINGLE' | 'ALL';

const TRACK_COVER_MAP: Record<string, { src: string; pos?: string }> = {
  'bullet-spray': { src: '/Artist/14.jpg', pos: 'object-center' },
  'buhata-ba': { src: '/Artist/16.jpg', pos: 'object-[50%_68%]' },
  'butangig-tubig': { src: '/Artist/3.webp', pos: 'object-center' },
  'dali-dali': { src: '/Artist/1.webp', pos: 'object-center' },
  'gikan-ni-lord': { src: '/Artist/15.jpg', pos: 'object-[50%_70%]' },
  'halugon-tika': { src: '/Artist/4.webp', pos: 'object-center' },
  'new-page': { src: '/Artist/13.jpg', pos: 'object-center' },
  'playa-one': { src: '/Artist/6.webp', pos: 'object-center' },
};

const ROOT_MENU_ITEMS: Array<{
  id: 'album' | 'single' | 'all' | 'shuffle' | 'nowPlaying';
  label: string;
  hasSubmenu: boolean;
}> = [
  { id: 'album', label: '7665 Album', hasSubmenu: true },
  { id: 'single', label: 'Singles', hasSubmenu: true },
  { id: 'all', label: 'All Songs', hasSubmenu: true },
  { id: 'shuffle', label: 'Shuffle Songs', hasSubmenu: false },
  { id: 'nowPlaying', label: 'Now Playing', hasSubmenu: true },
];

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Lightweight 2D canvas LCD spectrum meter inside the iPod Now Playing screen.
 */
const IpodLcdMiniMeter: React.FC<{
  isPlaying: boolean;
  readFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
}> = ({ isPlaying, readFrequencyData }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bins = new Uint8Array(new ArrayBuffer(32));
    let rafId = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasAudio = isPlaying && readFrequencyData(bins);
      const bars = 8;
      const barW = 3;
      const gap = 2;

      for (let i = 0; i < bars; i++) {
        const raw = hasAudio ? bins[i * 2 + 1] / 255 : 0.16;
        const bh = Math.max(2, Math.round(raw * (h - 2)));
        const x = i * (barW + gap);
        const y = h - bh;
        ctx.fillStyle = i >= 6 && raw > 0.65 ? '#D97706' : '#0D4F2B';
        ctx.fillRect(x, y, barW, bh);
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, readFrequencyData]);

  return (
    <canvas
      ref={canvasRef}
      width={40}
      height={14}
      aria-hidden="true"
      className="shrink-0 opacity-85"
    />
  );
};

export const Album7665Section: React.FC<{
  releaseTab: ReleaseTab;
  onChangeReleaseTab: (tab: ReleaseTab) => void;
}> = ({ releaseTab, onChangeReleaseTab }) => {
  const {
    tracks,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    readFrequencyData,
  } = useAudioEngine();

  const [screenMode, setScreenMode] = useState<IpodScreenMode>('nowPlaying');
  const [folder, setFolder] = useState<IpodFolder>(releaseTab);
  const [menuCursor, setMenuCursor] = useState(0);
  const [trackCursor, setTrackCursor] = useState(0);

  const didMountRef = useRef(false);
  const trackRowRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const wheelDragRef = useRef<{ active: boolean; lastAngle: number; accumRad: number }>({
    active: false,
    lastAngle: 0,
    accumRad: 0,
  });

  // Sync navbar/header ALBUM | SINGLE tab selection straight into the iPod screen tracklist
  useEffect(() => {
    setFolder(releaseTab);
    setTrackCursor(0);
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    setScreenMode('tracklist');
  }, [releaseTab]);

  const folderTracks: TrackItem[] =
    folder === 'ALL' ? tracks : tracks.filter((t) => t.releaseType === folder);

  // Keep highlighted iPod song row scrolled into view inside the 4:3 LCD
  useEffect(() => {
    if (screenMode !== 'tracklist') return;
    const rowEl = trackRowRefs.current[trackCursor];
    rowEl?.scrollIntoView({ block: 'nearest' });
  }, [trackCursor, screenMode]);

  const sameReleaseTracks = tracks.filter((t) => t.releaseType === currentTrack.releaseType);
  const currentIdxInRelease = Math.max(
    0,
    sameReleaseTracks.findIndex((t) => t.id === currentTrack.id)
  );

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const coverInfo = TRACK_COVER_MAP[currentTrack.id] ?? {
    src: '/Artist/16.jpg',
    pos: 'object-[50%_68%]',
  };

  const folderHeaderTitle =
    folder === 'ALBUM' ? '7665 Album' : folder === 'SINGLE' ? 'Singles' : 'All Songs';

  const headerTitle =
    screenMode === 'nowPlaying'
      ? 'Now Playing'
      : screenMode === 'tracklist'
        ? folderHeaderTitle
        : 'iPod';

  const handleShufflePlay = () => {
    if (tracks.length === 0) return;
    const pool = tracks.length > 1 ? tracks.filter((t) => t.id !== currentTrack.id) : tracks;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onChangeReleaseTab(pick.releaseType);
    setFolder(pick.releaseType);
    playTrack(pick);
    setScreenMode('nowPlaying');
  };

  const openFolderTracklist = (nextFolder: IpodFolder) => {
    setFolder(nextFolder);
    if (nextFolder === 'ALBUM' || nextFolder === 'SINGLE') {
      onChangeReleaseTab(nextFolder);
    }
    const list = nextFolder === 'ALL' ? tracks : tracks.filter((t) => t.releaseType === nextFolder);
    const activeIdx = list.findIndex((t) => t.id === currentTrack.id);
    setTrackCursor(activeIdx >= 0 ? activeIdx : 0);
    setScreenMode('tracklist');
  };

  const executeRootMenuItem = (idx: number) => {
    const item = ROOT_MENU_ITEMS[idx];
    if (!item) return;
    if (item.id === 'album') openFolderTracklist('ALBUM');
    else if (item.id === 'single') openFolderTracklist('SINGLE');
    else if (item.id === 'all') openFolderTracklist('ALL');
    else if (item.id === 'shuffle') handleShufflePlay();
    else if (item.id === 'nowPlaying') setScreenMode('nowPlaying');
  };

  // Authentic iPod MENU hierarchy: Now Playing -> Tracklist -> Root Menu -> Now Playing
  const handleMenuPress = () => {
    if (screenMode === 'nowPlaying') {
      const activeIdx = folderTracks.findIndex((t) => t.id === currentTrack.id);
      setTrackCursor(activeIdx >= 0 ? activeIdx : 0);
      setScreenMode('tracklist');
    } else if (screenMode === 'tracklist') {
      setScreenMode('menu');
    } else {
      setScreenMode('nowPlaying');
    }
  };

  const stepCursor = (delta: 1 | -1) => {
    if (screenMode === 'menu') {
      setMenuCursor((prev) => (prev + delta + ROOT_MENU_ITEMS.length) % ROOT_MENU_ITEMS.length);
    } else if (screenMode === 'tracklist' && folderTracks.length > 0) {
      setTrackCursor((prev) => (prev + delta + folderTracks.length) % folderTracks.length);
    } else if (screenMode === 'nowPlaying') {
      if (delta > 0) nextTrack();
      else prevTrack();
    }
  };

  const handleCenterSelect = () => {
    if (screenMode === 'menu') {
      executeRootMenuItem(menuCursor);
    } else if (screenMode === 'tracklist') {
      const picked = folderTracks[trackCursor];
      if (picked) {
        if (picked.id === currentTrack.id) {
          if (!isPlaying) togglePlay();
        } else {
          playTrack(picked);
        }
        setScreenMode('nowPlaying');
      }
    } else {
      togglePlay();
    }
  };

  // Rotary Click Wheel drag gesture (real circular iPod thumb scrolling!)
  const getWheelAngle = (clientX: number, clientY: number): number | null => {
    const el = wheelRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    // Ignore center button dead-zone
    if (dist < 34) return null;
    return Math.atan2(dy, dx);
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const ang = getWheelAngle(e.clientX, e.clientY);
    if (ang === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    wheelDragRef.current = { active: true, lastAngle: ang, accumRad: 0 };
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!wheelDragRef.current.active) return;
    const ang = getWheelAngle(e.clientX, e.clientY);
    if (ang === null) return;
    let diff = ang - wheelDragRef.current.lastAngle;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    wheelDragRef.current.lastAngle = ang;
    wheelDragRef.current.accumRad += diff;

    const STEP_RAD = 0.42; // ~24 degrees per click-wheel tick
    while (wheelDragRef.current.accumRad >= STEP_RAD) {
      wheelDragRef.current.accumRad -= STEP_RAD;
      stepCursor(1);
    }
    while (wheelDragRef.current.accumRad <= -STEP_RAD) {
      wheelDragRef.current.accumRad += STEP_RAD;
      stepCursor(-1);
    }
  };

  const stopWheelDrag = () => {
    wheelDragRef.current.active = false;
    wheelDragRef.current.accumRad = 0;
  };

  // Preview cover in split root menu reacts to highlighted menu item
  const menuPreviewCover =
    ROOT_MENU_ITEMS[menuCursor]?.id === 'single'
      ? TRACK_COVER_MAP['bullet-spray']
      : coverInfo;

  return (
    <section id="album-7665" className="relative py-20 sm:py-28 px-4 sm:px-8 bg-[#0B0C0E]">
      <div className="mx-auto max-w-7xl">
        {/* Section Header + Quick iPod Folder Pills */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
            ALBUM &amp; SINGLES
          </h2>

          <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#171B22] border border-white/10 p-1.5">
            {(['ALBUM', 'SINGLE'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => openFolderTracklist(tab)}
                className={`rounded-full px-5 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                  releaseTab === tab
                    ? 'bg-[#FACC15] text-[#0B0C0E] font-bold'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Balanced Studio Stage: Left Real iPod Nano Player + Right 3D Audio-Reactive Hrld Vicada */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[32px] border border-white/12 bg-gradient-to-br from-[#0D4F2B]/35 via-[#111519] to-[#0B0C0E] p-5 sm:p-8 lg:p-10 shadow-2xl">
          {/* Left 5 Cols: Anodized Emerald iPod Nano with Full On-Screen Menu & Click Wheel */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div
              className="relative w-full max-w-[374px] rounded-[36px] p-5 sm:p-6 select-none border border-[#22C55E]/25"
              style={{
                background:
                  'linear-gradient(155deg, #166B3C 0%, #0D4F2B 46%, #08351C 100%)',
                boxShadow:
                  'inset 0 2px 2px rgba(255,255,255,0.28), inset 0 -4px 10px rgba(0,0,0,0.52), 0 28px 54px -14px rgba(0,0,0,0.88)',
              }}
            >
              {/* Top Metallic Chamfer Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-7 top-[3px] h-[1.5px] rounded-full bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />

              {/* Recessed Glossy Black Screen Bezel */}
              <div className="rounded-[14px] bg-[#0B0C0E] p-[6px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.95),0_1px_0_rgba(255,255,255,0.18)]">
                {/* Backlit 4:3 iPod Nano LCD Display */}
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[9px] bg-[#F7F7F5] text-[#111317] flex flex-col justify-between shadow-inner">
                  {/* Top Satin iPod Status Bar */}
                  <div className="flex h-6 shrink-0 items-center justify-between border-b border-[#BFC5CE] bg-gradient-to-b from-[#FFFFFF] via-[#EAECEF] to-[#D2D7E0] px-2.5">
                    <span className="font-sans text-[11px] font-bold tracking-tight text-[#181B20] truncate">
                      {headerTitle}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      {isPlaying ? (
                        <Play className="h-2.5 w-2.5 fill-[#0D4F2B] text-[#0D4F2B]" />
                      ) : (
                        <Pause className="h-2.5 w-2.5 fill-[#6B7280] text-[#6B7280]" />
                      )}

                      {/* Glossy 3D Green Battery */}
                      <div className="flex items-center" aria-hidden="true">
                        <div className="relative h-[10px] w-[20px] rounded-[2px] border border-[#4B5563] bg-[#E5E7EB] p-[1px]">
                          <div className="h-full w-[88%] rounded-[1px] bg-gradient-to-b from-[#86EFAC] via-[#22C55E] to-[#15803D]" />
                        </div>
                        <div className="h-[5px] w-[2px] rounded-r-[1px] bg-[#4B5563]" />
                      </div>
                    </div>
                  </div>

                  {/* SCREEN 1: Root Split-Screen iPod Menu */}
                  {screenMode === 'menu' && (
                    <div className="grid flex-1 grid-cols-12 overflow-hidden">
                      <div className="col-span-7 flex flex-col justify-between border-r border-[#D1D5DB] bg-[#F9FAFB] py-1">
                        <div>
                          {ROOT_MENU_ITEMS.map((item, idx) => {
                            const focused = idx === menuCursor;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onMouseEnter={() => setMenuCursor(idx)}
                                onClick={() => {
                                  setMenuCursor(idx);
                                  executeRootMenuItem(idx);
                                }}
                                className={`flex w-full items-center justify-between px-2.5 py-[5px] text-left font-sans text-[11.5px] font-bold cursor-pointer ${
                                  focused
                                    ? 'bg-gradient-to-b from-[#166B3C] to-[#0D4F2B] text-[#FACC15]'
                                    : 'text-[#181B20] hover:bg-[#ECEFF3]'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  {item.id === 'shuffle' && (
                                    <Shuffle
                                      className={`h-3 w-3 shrink-0 ${
                                        focused ? 'text-[#FACC15]' : 'text-[#0D4F2B]'
                                      }`}
                                    />
                                  )}
                                  <span className="truncate">{item.label}</span>
                                </span>
                                {item.hasSubmenu && (
                                  <ChevronRight
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      focused ? 'text-[#FACC15]' : 'text-[#6B7280]'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <p className="px-2.5 pb-0.5 font-mono-tech text-[9px] text-[#6B7280]">
                          {tracks.length} SONGS • CDO 9000
                        </p>
                      </div>

                      {/* Right Half: Classic Split-Screen Cover Preview */}
                      <div className="col-span-5 flex flex-col items-center justify-center bg-gradient-to-b from-[#F3F4F6] to-[#E2E5EC] p-2.5">
                        <div
                          className="aspect-square w-full overflow-hidden rounded-[4px] border border-black/20 shadow-md"
                          style={{ transform: 'perspective(380px) rotateY(-10deg)' }}
                        >
                          <img
                            src={menuPreviewCover.src}
                            alt={currentTrack.title}
                            className={`h-full w-full object-cover ${
                              menuPreviewCover.pos ?? 'object-center'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SCREEN 2: Authentic Full iPod Song List */}
                  {screenMode === 'tracklist' && (
                    <div className="flex-1 overflow-y-auto bg-[#F9FAFB] py-0.5">
                      {folderTracks.map((track, idx) => {
                        const focused = idx === trackCursor;
                        const activePlaying = track.id === currentTrack.id;
                        return (
                          <button
                            key={track.id}
                            ref={(el) => {
                              trackRowRefs.current[idx] = el;
                            }}
                            type="button"
                            onMouseEnter={() => setTrackCursor(idx)}
                            onClick={() => {
                              setTrackCursor(idx);
                              if (activePlaying) {
                                if (!isPlaying) togglePlay();
                              } else {
                                playTrack(track);
                              }
                              setScreenMode('nowPlaying');
                            }}
                            className={`flex w-full items-center justify-between gap-2 border-b border-black/[0.05] px-2.5 py-[5.5px] text-left font-sans text-[11.5px] cursor-pointer ${
                              focused
                                ? 'bg-gradient-to-b from-[#166B3C] to-[#0D4F2B] text-[#FACC15] font-bold'
                                : 'text-[#14171C] font-semibold hover:bg-[#ECEFF3]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`font-mono-tech text-[10px] ${
                                  focused ? 'text-[#FACC15]/90' : 'text-[#6B7280]'
                                }`}
                              >
                                {track.number}
                              </span>
                              <span className="truncate">{track.title}</span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {activePlaying ? (
                                <Volume2
                                  className={`h-3.5 w-3.5 ${
                                    focused ? 'text-[#FACC15]' : 'text-[#0D4F2B]'
                                  }`}
                                />
                              ) : (
                                <span
                                  className={`font-mono-tech text-[9.5px] ${
                                    focused ? 'text-[#F4F3EF]/85' : 'text-[#6B7280]'
                                  }`}
                                >
                                  {track.bpm.replace(' BPM', '')}
                                </span>
                              )}
                              <ChevronRight
                                className={`h-3 w-3 ${
                                  focused ? 'text-[#FACC15]' : 'text-[#9CA3AF]'
                                }`}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* SCREEN 3: Classic 3rd-Gen Nano "Now Playing" View */}
                  {screenMode === 'nowPlaying' && (
                    <>
                      <div className="flex flex-1 items-center gap-3.5 px-3.5 pt-2.5 pb-1 overflow-hidden">
                        {/* 3D Angled Album Sleeve + Signature Glossy Floor Reflection */}
                        <button
                          type="button"
                          onClick={handleMenuPress}
                          title="Tap cover or press MENU to browse songs"
                          className="relative w-[42%] shrink-0 self-start pt-0.5 text-left cursor-pointer focus:outline-none"
                        >
                          <div
                            style={{
                              transform: 'perspective(460px) rotateY(14deg)',
                              transformOrigin: 'left center',
                            }}
                          >
                            <div className="relative aspect-square w-full overflow-hidden bg-[#0B0C0E] border border-black/20 shadow-[2px_4px_10px_rgba(0,0,0,0.28)]">
                              <img
                                src={coverInfo.src}
                                alt={`${currentTrack.title} cover`}
                                className={`h-full w-full object-cover ${
                                  coverInfo.pos ?? 'object-center'
                                }`}
                              />
                              <span className="absolute top-1 left-1 rounded-[2px] bg-[#FACC15] px-1 py-[1px] font-mono-tech text-[8px] font-bold leading-none text-[#0B0C0E]">
                                {currentTrack.releaseType === 'SINGLE' ? 'SWITCH' : '7665'}
                              </span>
                            </div>

                            {/* Mirrored Floor Reflection */}
                            <div
                              aria-hidden="true"
                              className="pointer-events-none h-6 w-full overflow-hidden opacity-40"
                              style={{
                                transform: 'scaleY(-1)',
                                maskImage:
                                  'linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 100%)',
                                WebkitMaskImage:
                                  'linear-gradient(to top, rgba(0,0,0,0.75) 0%, transparent 100%)',
                              }}
                            >
                              <img
                                src={coverInfo.src}
                                alt=""
                                className={`h-24 w-full object-cover ${
                                  coverInfo.pos ?? 'object-center'
                                }`}
                              />
                            </div>
                          </div>
                        </button>

                        {/* Right Metadata Column */}
                        <div className="min-w-0 flex-1 pr-1">
                          <h3 className="font-sans text-[15px] sm:text-[16px] font-extrabold leading-tight tracking-tight text-[#0B0C0E] truncate">
                            {currentTrack.title}
                          </h3>
                          <p className="mt-0.5 font-sans text-[12px] font-semibold text-[#374151] truncate">
                            Hrld Vicada
                          </p>
                          <p className="font-sans text-[11px] font-medium text-[#6B7280] truncate">
                            {currentTrack.album}
                          </p>

                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="font-sans text-[11px] font-bold text-[#1F2937]">
                              {currentIdxInRelease + 1} of {sameReleaseTracks.length}
                            </span>
                            <IpodLcdMiniMeter
                              isPlaying={isPlaying}
                              readFrequencyData={readFrequencyData}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Scrubbable Glossy iPod Progress Bar */}
                      <div className="px-3.5 pb-2.5 pt-0.5">
                        <div className="flex items-center gap-2">
                          <span className="w-7 font-sans text-[10.5px] font-bold tabular-nums text-[#111317]">
                            {formatSeconds(currentTime)}
                          </span>

                          <div className="relative flex-1 h-4 flex items-center">
                            <label htmlFor="album-scrub" className="sr-only">
                              Seek position in {currentTrack.title}
                            </label>
                            <div className="pointer-events-none relative h-[8px] w-full overflow-hidden rounded-[2px] bg-gradient-to-b from-[#C8CDD5] to-[#E6E8EC] shadow-[inset_0_1px_2px_rgba(0,0,0,0.22)]">
                              <div
                                style={{ width: `${progressPct}%` }}
                                className="relative h-full bg-gradient-to-r from-[#0D4F2B] via-[#16A34A] to-[#FACC15]"
                              >
                                <div className="absolute inset-x-0 top-0 h-[3px] bg-white/40" />
                              </div>
                            </div>

                            <input
                              id="album-scrub"
                              type="range"
                              min={0}
                              max={duration || 100}
                              step={0.1}
                              value={currentTime}
                              onChange={(e) => seek(Number(e.target.value))}
                              className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
                            />
                          </div>

                          <span className="w-7 text-right font-sans text-[10.5px] font-bold tabular-nums text-[#111317]">
                            {formatSeconds(duration)}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Iconic Rotary Click Wheel (Supports Touch/Drag Dialing + Cardinal Buttons) */}
              <div className="mt-6 mb-1.5 flex items-center justify-center">
                <div
                  ref={wheelRef}
                  onPointerDown={handleWheelPointerDown}
                  onPointerMove={handleWheelPointerMove}
                  onPointerUp={stopWheelDrag}
                  onPointerCancel={stopWheelDrag}
                  onWheel={(e) => {
                    if (Math.abs(e.deltaY) < 4) return;
                    e.preventDefault();
                    stepCursor(e.deltaY > 0 ? 1 : -1);
                  }}
                  className="relative flex h-[186px] w-[186px] sm:h-[198px] sm:w-[198px] items-center justify-center rounded-full bg-gradient-to-b from-[#FAF9F5] to-[#E5E3DA] touch-none cursor-grab active:cursor-grabbing"
                  style={{
                    boxShadow:
                      'inset 0 1px 2px rgba(255,255,255,0.95), 0 6px 16px rgba(0,0,0,0.38)',
                  }}
                >
                  {/* Top: MENU */}
                  <button
                    type="button"
                    onClick={handleMenuPress}
                    aria-label="iPod Menu"
                    className="absolute top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 font-sans text-[11px] font-extrabold tracking-[0.14em] text-[#5B616E] hover:text-[#0D4F2B] active:scale-95 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4F2B] rounded"
                  >
                    MENU
                  </button>

                  {/* Left: Previous / Scroll Up */}
                  <button
                    type="button"
                    onClick={() => {
                      if (screenMode === 'nowPlaying') prevTrack();
                      else stepCursor(-1);
                    }}
                    aria-label={screenMode === 'nowPlaying' ? 'Previous track' : 'Move up'}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 p-2 text-[#5B616E] hover:text-[#0D4F2B] active:scale-90 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4F2B] rounded-full"
                  >
                    <SkipBack className="h-4 w-4 fill-current" />
                  </button>

                  {/* Right: Next / Scroll Down */}
                  <button
                    type="button"
                    onClick={() => {
                      if (screenMode === 'nowPlaying') nextTrack();
                      else stepCursor(1);
                    }}
                    aria-label={screenMode === 'nowPlaying' ? 'Next track' : 'Move down'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-2 text-[#5B616E] hover:text-[#0D4F2B] active:scale-90 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4F2B] rounded-full"
                  >
                    <SkipForward className="h-4 w-4 fill-current" />
                  </button>

                  {/* Bottom: Play / Pause */}
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? 'Pause track' : 'Play track'}
                    className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-3 py-1 text-[#5B616E] hover:text-[#0D4F2B] active:scale-90 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4F2B] rounded"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <Pause className="h-3.5 w-3.5 fill-current" />
                  </button>

                  {/* Center Select Button */}
                  <button
                    type="button"
                    onClick={handleCenterSelect}
                    aria-label="iPod Center Select"
                    style={{
                      background:
                        'linear-gradient(155deg, #09381E 0%, #0D4F2B 55%, #136839 100%)',
                      boxShadow:
                        'inset 0 2px 5px rgba(0,0,0,0.5), 0 1px 1px rgba(255,255,255,0.6)',
                    }}
                    className="h-[68px] w-[68px] sm:h-[72px] sm:w-[72px] rounded-full border border-black/25 active:scale-95 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15]"
                  />
                </div>
              </div>
            </div>

            <p className="mt-3.5 text-center font-mono-tech text-[10.5px] tracking-[0.18em] text-white/50">
              PRESS <span className="text-[#FACC15]">MENU</span> OR SPIN WHEEL TO BROWSE TRACKS
            </p>
          </div>

          {/* Right 7 Cols: 3D Hrld Vicada Vibing Live to the Active iPod Track */}
          <div className="lg:col-span-7">
            <Hrld3DVibeStage
              isPlaying={isPlaying}
              trackTitle={currentTrack.title}
              trackAlbum={currentTrack.album}
              trackVibe={currentTrack.vibe}
              trackBpm={currentTrack.bpm}
              readFrequencyData={readFrequencyData}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
