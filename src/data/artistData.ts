import {
  ALL_TRACKS,
  DEFAULT_TRACK,
  PORTFOLIO_DATA,
  type PhotoItem,
  type StickerItem,
  type TrackItem,
  type VideoItem,
} from './catalog';

export type { PhotoItem, StickerItem, TrackItem, VideoItem };

export const ALBUM_7665_TRACKS: TrackItem[] = PORTFOLIO_DATA.tracks.album7665;
export const SWITCH_ALBUM_TRACKS: TrackItem[] = PORTFOLIO_DATA.tracks.switchAlbum;
export const EP_TRACKS: TrackItem[] = PORTFOLIO_DATA.tracks.ep;
export const SINGLE_TRACKS: TrackItem[] = PORTFOLIO_DATA.tracks.singles;
export { ALL_TRACKS, DEFAULT_TRACK };
export const PERFORMANCE_AND_MV_VIDEOS: VideoItem[] = PORTFOLIO_DATA.videos;
export const LOT_STICKERS: StickerItem[] = PORTFOLIO_DATA.stickers;
export const ARTIST_GALLERY: PhotoItem[] = PORTFOLIO_DATA.gallery;
export const STREAMING_LINKS = PORTFOLIO_DATA.streamingLinks;
