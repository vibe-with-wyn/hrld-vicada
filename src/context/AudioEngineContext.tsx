import React, { createContext, useContext, useRef, useState, useEffect, useCallback } from 'react';
import { TrackItem } from '../data/catalog';
import { usePortfolio } from './PortfolioContext';

interface AudioEngineContextValue {
  tracks: TrackItem[];
  currentTrack: TrackItem;
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  playTrack: (track: TrackItem) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (time: number) => void;
  toggleMute: () => void;
  pauseForVideo: () => boolean;
  resumeFromVideo: () => void;
  /** Reads real-time FFT frequency data (0..255) without triggering React state re-renders */
  readFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
}

const AudioEngineContext = createContext<AudioEngineContextValue | null>(null);

export const AudioEngineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { allTracks, defaultTrack } = usePortfolio();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);
  const tracksRef = useRef<TrackItem[]>(allTracks);
  tracksRef.current = allTracks;

  const safeIndex = allTracks.length > 0 ? Math.min(currentIndex, allTracks.length - 1) : 0;
  const currentTrack = allTracks[safeIndex] ?? defaultTrack;

  const ensureWebAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    if (!sourceConnectedRef.current && audioCtxRef.current) {
      try {
        const analyser = audioCtxRef.current.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.82;
        const source = audioCtxRef.current.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(audioCtxRef.current.destination);
        analyserRef.current = analyser;
        sourceConnectedRef.current = true;
      } catch {
        // Fallback if already connected
      }
    }
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.crossOrigin = 'anonymous';
    audio.src = tracksRef.current[0]?.src ?? '';
    audioRef.current = audio;

    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onEnded = () => {
      const list = tracksRef.current;
      if (list.length === 0) return;
      setCurrentIndex((prev) => {
        const nextIdx = (prev + 1) % list.length;
        audio.src = list[nextIdx].src;
        audio.currentTime = 0;
        audio.play().catch(() => setIsPlaying(false));
        return nextIdx;
      });
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, []);

  const playTrack = useCallback(
    (track: TrackItem) => {
      const audio = audioRef.current;
      if (!audio) return;
      ensureWebAudioGraph();
      const idx = tracksRef.current.findIndex((t) => t.id === track.id);
      if (idx !== -1 && idx !== currentIndex) {
        setCurrentIndex(idx);
        audio.src = track.src;
        audio.currentTime = 0;
      } else if (!audio.src.endsWith(track.src)) {
        audio.src = track.src;
      }
      audio.play().catch(() => setIsPlaying(false));
    },
    [currentIndex, ensureWebAudioGraph]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    ensureWebAudioGraph();
    if (audio.paused) {
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [ensureWebAudioGraph]);

  // Global Spacebar play/pause shortcut (ignores text inputs, links, SoundGate & InquiryModal)
  useEffect(() => {
    let handledSpaceDown = false;

    const isSpaceKey = (e: KeyboardEvent) => e.code === 'Space' || e.key === ' ';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!isSpaceKey(e)) return;

      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="textbox"], [role="combobox"], a[href], summary'
        )
      ) {
        return;
      }

      if (
        document.querySelector(
          '[aria-label="Enter Hrld Vicada portfolio"], dialog[open][aria-labelledby="inquiry-modal-title"]'
        )
      ) {
        return;
      }

      e.preventDefault();
      handledSpaceDown = true;
      togglePlay();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!handledSpaceDown || !isSpaceKey(e)) return;
      handledSpaceDown = false;
      e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [togglePlay]);

  const nextTrack = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    const nextIdx = (currentIndex + 1) % list.length;
    playTrack(list[nextIdx]);
  }, [currentIndex, playTrack]);

  const prevTrack = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    const prevIdx = (currentIndex - 1 + list.length) % list.length;
    playTrack(list[prevIdx]);
  }, [currentIndex, playTrack]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  }, []);

  const pauseForVideo = useCallback((): boolean => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
      return true;
    }
    return false;
  }, []);

  const resumeFromVideo = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.paused) return;
    ensureWebAudioGraph();
    audio.play().catch(() => setIsPlaying(false));
  }, [ensureWebAudioGraph]);

  const readFrequencyData = useCallback((target: Uint8Array<ArrayBuffer>): boolean => {
    const analyser = analyserRef.current;
    const audio = audioRef.current;
    if (!analyser || !audio || audio.paused) return false;
    analyser.getByteFrequencyData(target);
    return true;
  }, []);

  return (
    <AudioEngineContext.Provider
      value={{
        tracks: allTracks,
        currentTrack,
        isPlaying,
        isMuted,
        currentTime,
        duration,
        playTrack,
        togglePlay,
        nextTrack,
        prevTrack,
        seek,
        toggleMute,
        pauseForVideo,
        resumeFromVideo,
        readFrequencyData,
      }}
    >
      {children}
    </AudioEngineContext.Provider>
  );
};

export const useAudioEngine = () => {
  const ctx = useContext(AudioEngineContext);
  if (!ctx) throw new Error('useAudioEngine must be used within AudioEngineProvider');
  return ctx;
};
