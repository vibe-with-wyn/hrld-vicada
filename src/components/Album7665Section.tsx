import React, { useEffect, useMemo, useRef, useState } from 'react';
import { STREAMING_LINKS, TrackItem } from '../data/artistData';
import { useAudioEngine } from '../context/AudioEngineContext';

export type ReleaseTab = 'ALBUM' | 'EP' | 'SINGLE';

interface ReleaseGroup {
  id: string;
  title: string;
  releaseType: ReleaseTab;
  albumKey: string;
  coverSrc?: string;
  coverPos?: string;
  isPlaceholder?: boolean;
  slotCode?: string;
  tracks: TrackItem[];
}

const RELEASE_META: Array<{
  id: string;
  title: string;
  releaseType: ReleaseTab;
  albumKey: string;
  coverSrc: string;
  coverPos?: string;
}> = [
  {
    id: 'release-7665',
    title: '7665',
    releaseType: 'ALBUM',
    albumKey: '7665 ALBUM',
    coverSrc: '/Albums/7665%20ALBUM/7665%20Cover%20Art.PNG',
    coverPos: 'object-center',
  },
  {
    id: 'release-switch',
    title: 'SWITCH',
    releaseType: 'ALBUM',
    albumKey: 'SWITCH ALBUM',
    coverSrc: '/Albums/Switch/Switch%20Cover%20Art.PNG',
    coverPos: 'object-center',
  },
  {
    id: 'release-ep',
    title: 'HRLD EP',
    releaseType: 'EP',
    albumKey: 'HRLD EP',
    coverSrc: '/EP/EP%20Cover%20Art.PNG',
    coverPos: 'object-center',
  },
];

// Archive / upcoming placeholders using artist photography to demonstrate multi-release C-orbit scale
const PLACEHOLDER_RELEASES: ReleaseGroup[] = [
  { id: 'ph-s1', title: 'SINGLE 01', releaseType: 'SINGLE', albumKey: '', coverSrc: '/Artist/14.jpg', coverPos: 'object-center', isPlaceholder: true, slotCode: 'S01', tracks: [] },
  { id: 'ph-a3', title: 'ALBUM 03', releaseType: 'ALBUM', albumKey: '', coverSrc: '/Artist/16.jpg', coverPos: 'object-[50%_68%]', isPlaceholder: true, slotCode: 'LP3', tracks: [] },
  { id: 'ph-e2', title: 'EP 02', releaseType: 'EP', albumKey: '', coverSrc: '/Artist/15.jpg', coverPos: 'object-[50%_70%]', isPlaceholder: true, slotCode: 'EP2', tracks: [] },
  { id: 'ph-s2', title: 'SINGLE 02', releaseType: 'SINGLE', albumKey: '', coverSrc: '/Artist/17.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'S02', tracks: [] },
  { id: 'ph-s3', title: 'SINGLE 03', releaseType: 'SINGLE', albumKey: '', coverSrc: '/Artist/18.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'S03', tracks: [] },
  { id: 'ph-a4', title: 'ALBUM 04', releaseType: 'ALBUM', albumKey: '', coverSrc: '/Artist/19.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'LP4', tracks: [] },
  { id: 'ph-e3', title: 'EP 03', releaseType: 'EP', albumKey: '', coverSrc: '/Artist/20.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'EP3', tracks: [] },
  { id: 'ph-s4', title: 'SINGLE 04', releaseType: 'SINGLE', albumKey: '', coverSrc: '/Artist/7.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'S04', tracks: [] },
  { id: 'ph-s5', title: 'SINGLE 05', releaseType: 'SINGLE', albumKey: '', coverSrc: '/Artist/11.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'S05', tracks: [] },
  { id: 'ph-a5', title: 'ALBUM 05', releaseType: 'ALBUM', albumKey: '', coverSrc: '/Artist/5.webp', coverPos: 'object-center', isPlaceholder: true, slotCode: 'LP5', tracks: [] },
];

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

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
    seek,
  } = useAudioEngine();

  // Build one release entry per Album / EP / Single for the left cover wheel
  const releases = useMemo<ReleaseGroup[]>(() => {
    const groups: ReleaseGroup[] = [];
    for (const meta of RELEASE_META) {
      const groupTracks = tracks.filter((t) => t.album === meta.albumKey);
      if (groupTracks.length > 0) {
        groups.push({ ...meta, tracks: groupTracks });
      }
    }
    const singleTracks = tracks.filter((t) => t.releaseType === 'SINGLE');
    for (const single of singleTracks) {
      groups.push({
        id: `release-${single.id}`,
        title: single.title,
        releaseType: 'SINGLE',
        albumKey: single.album,
        coverSrc: '/Artist/14.jpg',
        coverPos: 'object-center',
        tracks: [single],
      });
    }
    return [...groups, ...PLACEHOLDER_RELEASES];
  }, [tracks]);

  const [activeReleaseId, setActiveReleaseId] = useState<string>(
    () => releases[0]?.id ?? 'release-7665'
  );
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    () => tracks[0]?.id ?? ''
  );

  const prevTabRef = useRef<ReleaseTab>(releaseTab);
  const lastTrackIdRef = useRef<string>(currentTrack.id);
  const wheelLockRef = useRef(0);
  const orbitZoneRef = useRef<HTMLDivElement | null>(null);
  const tracklistScrollRef = useRef<HTMLDivElement | null>(null);
  const releasesRef = useRef(releases);
  const activeReleaseIdxRef = useRef(0);
  const currentTrackRef = useRef(currentTrack);
  const isPlayingRef = useRef(isPlaying);
  const onChangeTabRef = useRef(onChangeReleaseTab);
  const playTrackRef = useRef(playTrack);

  // When navbar or header releaseTab explicitly changes, focus the matching release on the wheel
  useEffect(() => {
    if (prevTabRef.current === releaseTab) return;
    prevTabRef.current = releaseTab;
    const match =
      releases.find((r) => r.releaseType === releaseTab && !r.isPlaceholder) ??
      releases.find((r) => r.releaseType === releaseTab);
    if (match) {
      setActiveReleaseId(match.id);
      if (!match.tracks.some((t) => t.id === selectedTrackId) && match.tracks[0]) {
        setSelectedTrackId(match.tracks[0].id);
      }
    }
  }, [releaseTab, releases, selectedTrackId]);

  // Keep selected song synced only when currentTrack actually changes (avoids overriding manual wheel/tab browsing)
  useEffect(() => {
    if (lastTrackIdRef.current === currentTrack.id) return;
    lastTrackIdRef.current = currentTrack.id;
    setSelectedTrackId(currentTrack.id);
    const owning = releases.find((r) => r.tracks.some((t) => t.id === currentTrack.id));
    if (owning && releaseTab !== 'SINGLE') {
      setActiveReleaseId(owning.id);
    }
  }, [currentTrack.id, releases, releaseTab]);

  const activeReleaseIdx = useMemo(() => {
    if (releases.length === 0) return 0;
    const idx = releases.findIndex((r) => r.id === activeReleaseId);
    return idx >= 0 ? idx : 0;
  }, [releases, activeReleaseId]);

  releasesRef.current = releases;
  activeReleaseIdxRef.current = activeReleaseIdx;
  currentTrackRef.current = currentTrack;
  isPlayingRef.current = isPlaying;
  onChangeTabRef.current = onChangeReleaseTab;
  playTrackRef.current = playTrack;

  // Left wheel zone ONLY: scrolls releases on the left wheel independently (never scrolls the page or right list)
  useEffect(() => {
    const el = orbitZoneRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      const list = releasesRef.current;
      if (list.length <= 1) return;
      e.preventDefault();
      e.stopPropagation();

      if (Math.abs(e.deltaY) < 6) return;
      const now = performance.now();
      if (now - wheelLockRef.current < 240) return;
      wheelLockRef.current = now;

      const delta = e.deltaY > 0 ? 1 : -1;
      const nextIdx = (activeReleaseIdxRef.current + delta + list.length) % list.length;
      const nextRel = list[nextIdx];
      setActiveReleaseId(nextRel.id);
      prevTabRef.current = nextRel.releaseType;
      onChangeTabRef.current(nextRel.releaseType);
      if (tracklistScrollRef.current) {
        tracklistScrollRef.current.scrollTop = 0;
      }
      const firstTrack = nextRel.tracks[0];
      if (firstTrack) {
        lastTrackIdRef.current = firstTrack.id;
        setSelectedTrackId(firstTrack.id);
        playTrackRef.current(firstTrack);
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [releaseTab]);

  // Right tracklist zone ONLY: scrolls track rows independently (never scrolls the left wheel or page)
  useEffect(() => {
    const el = tracklistScrollRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.stopPropagation();

      // Auto-play the first song of the shown release when scrolling its tracklist if it isn't playing yet
      const rel = releasesRef.current[activeReleaseIdxRef.current];
      const firstTrack = rel?.tracks[0];
      const playingThisRelease = Boolean(
        rel?.tracks.some((t) => t.id === currentTrackRef.current.id) && isPlayingRef.current
      );
      if (firstTrack && !playingThisRelease) {
        lastTrackIdRef.current = firstTrack.id;
        setSelectedTrackId(firstTrack.id);
        playTrackRef.current(firstTrack);
      }

      const canScroll = el.scrollHeight > el.clientHeight + 1;
      if (!canScroll) {
        e.preventDefault();
        return;
      }
      const atTop = el.scrollTop <= 0 && e.deltaY < 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
      if (atTop || atBottom) {
        e.preventDefault();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [releaseTab]);

  const activeRelease = releases[activeReleaseIdx] ?? releases[0];
  const isShowingPlaceholder = Boolean(activeRelease?.isPlaceholder || activeRelease?.tracks.length === 0);

  // Active song shown in the bottom PLAY / PAUSE control bar for the active release
  const activeTrack: TrackItem | null = useMemo(() => {
    if (!activeRelease || activeRelease.tracks.length === 0) return null;
    return (
      activeRelease.tracks.find((t) => t.id === selectedTrackId) ??
      activeRelease.tracks.find((t) => t.id === currentTrack.id) ??
      activeRelease.tracks[0]
    );
  }, [activeRelease, selectedTrackId, currentTrack.id]);

  const selectReleaseCover = (rel: ReleaseGroup) => {
    const isSameRelease = rel.id === activeRelease?.id;
    setActiveReleaseId(rel.id);
    prevTabRef.current = rel.releaseType;
    onChangeReleaseTab(rel.releaseType);

    if (rel.isPlaceholder || rel.tracks.length === 0) return;

    const targetTrack =
      rel.tracks.find((t) => t.id === currentTrack.id) ?? rel.tracks[0];
    if (!targetTrack) return;
    lastTrackIdRef.current = targetTrack.id;
    setSelectedTrackId(targetTrack.id);

    if (isSameRelease && currentTrack.id === targetTrack.id) {
      togglePlay();
    } else {
      playTrack(targetTrack);
    }
  };

  const selectTrackRow = (track: TrackItem) => {
    setSelectedTrackId(track.id);
    if (track.id === currentTrack.id) {
      togglePlay();
    } else {
      playTrack(track);
    }
  };

  const isTrackPlaying = Boolean(activeTrack && currentTrack.id === activeTrack.id && isPlaying);
  const isTrackLoaded = Boolean(activeTrack && currentTrack.id === activeTrack.id);
  const progressPct =
    isTrackLoaded && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  // One cover per release positioned cleanly in a circular C-orbit on the left
  const orbitPositions = useMemo(() => {
    const count = releases.length;
    if (count === 0) return [];

    return releases.map((release, idx) => {
      const rel = (idx - activeReleaseIdx + count) % count;

      if (rel === 0) {
        return {
          release,
          isFocal: true,
          x: 82,
          y: 8,
          scale: 1,
          zIndex: 40,
          opacity: 1,
        };
      }

      if (rel === count - 1) {
        return {
          release,
          isFocal: false,
          x: 16,
          y: 98,
          scale: 0.72,
          zIndex: 28,
          opacity: 0.9,
        };
      }

      const arcItems = Math.max(1, count - 2);
      const stepIdx = rel - 1;
      const startDeg = count <= 3 ? 215 : 76;
      const endDeg = count <= 3 ? 250 : 286;
      const t = arcItems > 1 ? stepIdx / (arcItems - 1) : 0.5;
      const deg = startDeg + t * (endDeg - startDeg);
      const rad = (deg * Math.PI) / 180;
      const radius = count <= 3 ? 148 : 152;
      const arcScale = count <= 3 ? 0.62 : 0.34;

      return {
        release,
        isFocal: false,
        x: -26 + Math.cos(rad) * radius,
        y: 2 + Math.sin(rad) * radius,
        scale: arcScale,
        zIndex: 14 + stepIdx,
        opacity: 0.84,
      };
    });
  }, [releases, activeReleaseIdx]);

  return (
    <section
      id="album-7665"
      className="relative overflow-hidden pt-20 sm:pt-28 pb-10 sm:pb-12 px-4 sm:px-8 bg-[#0B0C0E] text-[#F4F3EF]"
    >
      {/* Open ambient emerald studio glow directly on the section canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(58% 62% at 50% 56%, rgba(13, 79, 43, 0.32) 0%, rgba(11, 12, 14, 0) 72%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        {/* Section Header + Release Option Tabs */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10">
          <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
            RELEASES
          </h2>

          <div className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#171B22] border border-white/10 p-1.5">
            {(['ALBUM', 'EP', 'SINGLE'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => onChangeReleaseTab(tab)}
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

        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12 lg:min-h-[460px]">
          {/* LEFT 6 COLS: One Cover Per Album / EP / Single */}
          <div className="lg:col-span-6 lg:border-r lg:border-white/[0.08] lg:pr-8 flex items-center justify-center">
            <div
              ref={orbitZoneRef}
              data-lenis-prevent
              className="relative hidden sm:flex h-[420px] w-full max-w-[520px] items-center justify-center overflow-hidden overscroll-contain"
            >
              {orbitPositions.map(({ release, isFocal, x, y, scale, zIndex, opacity }) => (
                <button
                  key={release.id}
                  type="button"
                  onClick={() => selectReleaseCover(release)}
                  aria-label={`${isFocal ? 'Play' : 'View'} ${release.title}`}
                  style={{
                    width: 200,
                    height: 200,
                    zIndex,
                    opacity,
                    transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`,
                    transition:
                      'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease',
                  }}
                  className={`group absolute overflow-hidden rounded-[4px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                    isFocal
                      ? 'shadow-[0_22px_50px_rgba(0,0,0,0.85)]'
                      : 'shadow-[0_12px_24px_rgba(0,0,0,0.65)] hover:opacity-100'
                  }`}
                >
                  {release.coverSrc ? (
                    <img
                      src={release.coverSrc}
                      alt={release.title}
                      width={200}
                      height={200}
                      loading="lazy"
                      decoding="async"
                      className={`h-full w-full object-cover transition-all duration-500 ${
                        release.coverPos ?? 'object-center'
                      } ${
                        isFocal
                          ? 'grayscale-0'
                          : 'grayscale contrast-125 brightness-75 group-hover:grayscale-0 group-hover:brightness-100'
                      }`}
                    />
                  ) : (
                    <div className="relative flex h-full w-full flex-col items-center justify-center border border-white/15 bg-gradient-to-br from-[#1B2026] via-[#121519] to-[#0B0C0E] p-4 text-center">
                      <div className="pointer-events-none absolute inset-4 rounded-full border border-white/[0.06]" />
                      <div className="pointer-events-none absolute inset-10 rounded-full border border-white/[0.04]" />
                      <span className="font-mono-tech text-[11px] font-bold tracking-[0.22em] text-white/45 group-hover:text-[#FACC15] transition-colors">
                        {release.releaseType}
                      </span>
                      <span className="mt-1 font-poster text-2xl tracking-wider text-white/25 group-hover:text-white/55 transition-colors">
                        {release.slotCode}
                      </span>
                    </div>
                  )}
                </button>
              ))}
            </div>

            {/* Mobile Release Cover Switcher */}
            <div className="flex sm:hidden w-full flex-col items-center gap-4">
              {!activeRelease ? null : (
                <>
                  <button
                    type="button"
                    onClick={() => selectReleaseCover(activeRelease)}
                    className="aspect-square w-56 overflow-hidden rounded-[6px] shadow-2xl cursor-pointer"
                  >
                    {activeRelease.coverSrc ? (
                      <img
                        src={activeRelease.coverSrc}
                        alt={activeRelease.title}
                        className={`h-full w-full object-cover ${activeRelease.coverPos ?? 'object-center'}`}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center border border-white/15 bg-[#121519]">
                        <span className="font-mono-tech text-xs tracking-[0.22em] text-white/50">
                          {activeRelease.releaseType}
                        </span>
                        <span className="mt-1 font-poster text-4xl tracking-wider text-white/30">
                          {activeRelease.slotCode}
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="flex w-full items-center gap-2.5 overflow-x-auto pb-1">
                    {releases.map((release) => {
                      const active = release.id === activeRelease.id;
                      return (
                        <button
                          key={release.id}
                          type="button"
                          onClick={() => selectReleaseCover(release)}
                          className={`h-14 w-14 shrink-0 overflow-hidden rounded-[4px] border transition-all cursor-pointer ${
                            active
                              ? 'border-[#FACC15] opacity-100'
                              : 'border-white/15 opacity-60 grayscale'
                          }`}
                        >
                          {release.coverSrc ? (
                            <img
                              src={release.coverSrc}
                              alt={release.title}
                              loading="lazy"
                              className={`h-full w-full object-cover ${release.coverPos ?? 'object-center'}`}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-[#14171C] font-mono-tech text-[9px] font-bold tracking-wider text-white/45">
                              {release.slotCode}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* RIGHT 6 COLS: Selected Release Header + Full Tracklist + Play Bar */}
          <div className="lg:col-span-6 lg:pl-2 flex flex-col justify-center min-w-0">
            {isShowingPlaceholder || !activeRelease || !activeTrack ? (
              <div className="py-8">
                <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] text-white/60 uppercase">
                  {activeRelease?.releaseType ?? 'RELEASE'} / COMING SOON
                </p>
                <h3 className="mt-1 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F4F3EF]">
                  {activeRelease?.title ?? 'UPCOMING RELEASE'}
                </h3>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const firstAlbum = releases.find((r) => r.releaseType === 'ALBUM' && !r.isPlaceholder);
                      if (firstAlbum) selectReleaseCover(firstAlbum);
                    }}
                    className="rounded-full bg-[#FACC15] px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[#0B0C0E] hover:bg-[#fde047] transition-colors cursor-pointer"
                  >
                    7665 ALBUM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const switchAlbum = releases.find((r) => r.id === 'release-switch');
                      if (switchAlbum) selectReleaseCover(switchAlbum);
                    }}
                    className="rounded-full border border-white/20 px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
                  >
                    SWITCH ALBUM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const epRel = releases.find((r) => r.releaseType === 'EP' && !r.isPlaceholder);
                      if (epRel) selectReleaseCover(epRel);
                    }}
                    className="rounded-full border border-white/20 px-5 py-2.5 font-mono-tech text-xs font-bold tracking-wider text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
                  >
                    HRLD EP
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] text-white/60 uppercase">
                  {activeRelease.releaseType} / {activeRelease.tracks.length} TRACKS
                </p>

                <h3 className="mt-1 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F4F3EF]">
                  {activeRelease.title}
                </h3>

                {/* Hairline Tracklist for the Selected Album / EP */}
                <div className="mt-5 border-t border-white/15">
                  <div
                    ref={tracklistScrollRef}
                    data-lenis-prevent
                    className="max-h-[210px] overflow-y-auto overscroll-contain divide-y divide-white/[0.06] pr-1"
                  >
                    {activeRelease.tracks.map((track) => {
                      const isRowSelected = track.id === activeTrack.id;
                      return (
                        <button
                          key={track.id}
                          type="button"
                          onClick={() => selectTrackRow(track)}
                          className={`flex w-full items-center justify-between gap-4 py-2 text-left transition-colors cursor-pointer ${
                            isRowSelected ? 'text-[#F4F3EF]' : 'text-white/55 hover:text-white/90'
                          }`}
                        >
                          <span className="flex items-center gap-4 min-w-0">
                            <span
                              className={`font-mono-tech text-[11px] tabular-nums ${
                                isRowSelected ? 'text-[#FACC15]' : 'text-white/40'
                              }`}
                            >
                              {track.number}
                            </span>
                            <span className="truncate font-mono-tech text-xs tracking-wider">
                              {track.title}
                            </span>
                          </span>

                          <span className="shrink-0 font-mono-tech text-[11px] tabular-nums text-white/50">
                            {track.duration}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Minimal Hairline Play Bar + Timer */}
                <div className="relative border-y border-white/15 py-2.5">
                  <div className="flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => selectTrackRow(activeTrack)}
                      className="inline-flex items-center gap-4 font-mono-tech text-xs tracking-[0.16em] text-[#F4F3EF] hover:text-[#FACC15] transition-colors cursor-pointer"
                    >
                      <span className="font-bold text-[#FACC15]">
                        {isTrackPlaying ? 'PAUSE' : 'PLAY'}
                      </span>
                      <span className="truncate max-w-[200px] sm:max-w-[280px]">
                        {activeTrack.title}
                      </span>
                    </button>

                    <span className="shrink-0 font-mono-tech text-[11px] tabular-nums tracking-wider text-white/60">
                      {isTrackLoaded ? formatSeconds(currentTime) : '0:00'} /{' '}
                      {activeTrack.duration}
                    </span>
                  </div>

                  {isTrackLoaded && (
                    <>
                      <div
                        aria-hidden="true"
                        style={{ width: `${progressPct}%` }}
                        className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] bg-[#FACC15] transition-[width] duration-150"
                      />
                      <input
                        type="range"
                        aria-label={`Seek position in ${activeTrack.title}`}
                        min={0}
                        max={duration || 100}
                        step={0.1}
                        value={currentTime}
                        onChange={(e) => seek(Number(e.target.value))}
                        className="absolute inset-x-0 -bottom-1 h-3 w-full opacity-0 cursor-pointer"
                      />
                    </>
                  )}
                </div>

                {/* Streaming Platforms */}
                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
                  {STREAMING_LINKS.map((platform) => (
                    <a
                      key={platform.label}
                      href={platform.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono-tech text-[11px] tracking-[0.18em] text-white/55 hover:text-[#FACC15] transition-colors"
                    >
                      {platform.label}
                    </a>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
