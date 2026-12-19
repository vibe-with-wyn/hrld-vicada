import portfolioRaw from './portfolio.json';

export type ReleaseType = 'ALBUM' | 'SINGLE' | 'EP';
export type MarqueeVariant = 'solid' | 'outline' | 'gold' | 'mono';

export interface TrackItem {
  id: string;
  number: string;
  title: string;
  album: string;
  releaseType: ReleaseType;
  src: string;
  duration: string;
  vibe: string;
  coverSrc?: string;
}

export interface ReleaseMetaItem {
  id: string;
  title: string;
  releaseType: ReleaseType;
  albumKey: string;
  coverSrc: string;
  coverPos?: string;
}

export interface PlaceholderReleaseItem {
  id: string;
  title: string;
  releaseType: ReleaseType;
  albumKey: string;
  coverSrc: string;
  coverPos?: string;
  isPlaceholder: true;
  slotCode: string;
}

export interface VideoItem {
  id: string;
  code: string;
  title: string;
  category: 'LIVE PERFORMANCE' | 'MV CLIP';
  src: string;
  poster: string;
  note: string;
}

export interface StickerItem {
  id: string;
  label: string;
  src: string;
  x: number;
  y: number;
  width: number;
  rotate: number;
  zIndex: number;
  trackId?: string;
}

export interface PhotoItem {
  id: string;
  src: string;
  caption: string;
  span: string;
  aspect: string;
  objectPos?: string;
}

export interface StreamingLinkItem {
  label: string;
  split: string[];
  href: string;
}

export interface MarqueeToken {
  text: string;
  variant: MarqueeVariant;
}

export interface StoryChapter {
  title: string;
  body: string;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  trackId?: string;
}

export interface CraftPillar {
  title: string;
  description: string;
}

export interface PortfolioData {
  site: {
    preloader: {
      coreText: string;
      imagesText: string;
      musicText: string;
      clipsText: string;
      soundOnLabel: string;
      enterMutedLabel: string;
    };
    nav: {
      logoSrc: string;
      releasesLabel: string;
      liveMvsLabel: string;
      stickerWallLabel: string;
      galleryLabel: string;
      bookingCtaLabel: string;
    };
    hero: {
      logoSrc: string;
      headlineLine1: string;
      headlineLine2: string;
      subtitlePrefix: string;
      subtitleHighlight: string;
      subtitleSuffix: string;
      storyCtaLabel: string;
      featuredTitle: string;
      featuredSubtitle: string;
      featuredImage: string;
      featuredImageAlt: string;
      backdropVideo: string;
      backdropPoster: string;
    };
    releasesSection: {
      sectionTitle: string;
      albumTabLabel: string;
      epTabLabel: string;
      singleTabLabel: string;
    };
    visualsSection: {
      sectionTitle: string;
      voidTag: string;
      allTabLabel: string;
      mvTabLabel: string;
      liveTabLabel: string;
    };
    stickerWallSection: {
      sectionTitle: string;
      helperText: string;
      resetButtonLabel: string;
      bgHeadlineLine1: string;
      bgHeadlineLine2: string;
      bgTagline: string;
    };
    gallerySection: {
      sectionTitle: string;
      subtitle: string;
    };
    footer: {
      headline: string;
      subtitle: string;
      bookingCtaLabel: string;
      logoSrc: string;
      copyrightName: string;
    };
  };
  marquee: {
    dividerIconSrc: string;
    items: MarqueeToken[];
  };
  booking: {
    managementEmail: string;
    messengerMobileUrl: string;
    messengerDesktopUrl: string;
    modalTitle: string;
    modalSubtitle: string;
  };
  streamingLinks: StreamingLinkItem[];
  releases: ReleaseMetaItem[];
  placeholderReleases: PlaceholderReleaseItem[];
  tracks: {
    album7665: TrackItem[];
    switchAlbum: TrackItem[];
    ep: TrackItem[];
    singles: TrackItem[];
    collections?: Record<string, TrackItem[]>;
  };
  videos: VideoItem[];
  stickers: StickerItem[];
  gallery: PhotoItem[];
  story: {
    backLabel: string;
    headline: string;
    introPrefix: string;
    introHighlight: string;
    introSuffix: string;
    featuredTrackId: string;
    catalogCtaLabel: string;
    heroImage: string;
    heroImageAlt: string;
    heroImagePos: string;
    journeyHeading: string;
    chapters: StoryChapter[];
    pillars: CraftPillar[];
  };
}

export function flattenTracks(data: PortfolioData): TrackItem[] {
  const customTracks = data.tracks.collections
    ? Object.values(data.tracks.collections).flat()
    : [];
  return [
    ...data.tracks.album7665,
    ...data.tracks.switchAlbum,
    ...data.tracks.ep,
    ...customTracks,
    ...data.tracks.singles,
  ];
}

export const PORTFOLIO_DATA = portfolioRaw as unknown as PortfolioData;
export const ALL_TRACKS: TrackItem[] = flattenTracks(PORTFOLIO_DATA);
export const DEFAULT_TRACK: TrackItem = ALL_TRACKS[0];
