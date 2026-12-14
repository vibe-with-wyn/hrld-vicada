export interface TrackItem {
  id: string;
  number: string;
  title: string;
  album: string;
  releaseType: 'ALBUM' | 'SINGLE';
  src: string;
  vibe: string;
  bpm: string;
}

export interface VideoItem {
  id: string;
  code: string;
  title: string;
  category: 'EP VISUAL' | 'ARTIST REEL';
  src: string;
  poster: string;
  note: string;
}

export interface StickerItem {
  id: string;
  label: string;
  src: string;
  x: number; // percentage across wall
  y: number; // percentage down wall
  width: number; // px on desktop
  rotate: number; // initial deg
  zIndex: number;
  trackId?: string; // clicking/double-clicking can trigger a track!
}

export interface PhotoItem {
  id: string;
  src: string;
  caption: string;
  span: string;
  aspect: string;
}

export const ALBUM_7665_TRACKS: TrackItem[] = [
  {
    id: 'buhata-ba',
    number: '01',
    title: 'BUHATA BA',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/BUHATA%20BA.mp3',
    vibe: 'Street Anthem, Heavy 808',
    bpm: '140 BPM',
  },
  {
    id: 'butangig-tubig',
    number: '02',
    title: 'BUTANGIG TUBIG',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/BUTANGIG%20TUBIG.mp3',
    vibe: 'CDO Bounce',
    bpm: '132 BPM',
  },
  {
    id: 'dali-dali',
    number: '03',
    title: 'DALI - DALI',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/DALI%20-%20DALI.mp3',
    vibe: 'Fast Cadence, Tight Pocket',
    bpm: '146 BPM',
  },
  {
    id: 'gikan-ni-lord',
    number: '04',
    title: 'GIKAN NI LORD',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/GIKAN%20NI%20LORD.mp3',
    vibe: 'Soulful Trap Testimony',
    bpm: '124 BPM',
  },
  {
    id: 'halugon-tika',
    number: '05',
    title: 'HALUGON TIKA',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/HALUGON%20TIKA.mp3',
    vibe: 'Late Night Melodic Rap',
    bpm: '118 BPM',
  },
  {
    id: 'new-page',
    number: '06',
    title: 'NEW PAGE',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/NEW%20PAGE.mp3',
    vibe: 'Crisp Drums, Introspective',
    bpm: '128 BPM',
  },
  {
    id: 'playa-one',
    number: '07',
    title: 'PLAYA ONE',
    album: '7665 ALBUM',
    releaseType: 'ALBUM',
    src: '/Albums/7665%20ALBUM/PLAYA%20ONE.mp3',
    vibe: 'Mindanao Night Cruise',
    bpm: '105 BPM',
  },
];

export const SINGLE_TRACKS: TrackItem[] = [
  {
    id: 'bullet-spray',
    number: '01',
    title: 'BULLET SPRAY',
    album: 'Switch',
    releaseType: 'SINGLE',
    src: '/Albums/Switch/Bullet%20Spray.mp3',
    vibe: 'Switch Single, Heavy Spray',
    bpm: '140 BPM',
  },
];

export const ALL_TRACKS: TrackItem[] = [...SINGLE_TRACKS, ...ALBUM_7665_TRACKS];
export const DEFAULT_TRACK: TrackItem = ALL_TRACKS[0];

export const EP_AND_REEL_VIDEOS: VideoItem[] = [
  {
    id: 'di-na-ikaw',
    code: 'EP 01',
    title: 'DI NA IKAW',
    category: 'EP VISUAL',
    src: '/EP/DI%20NA%20IKAW.mp4',
    poster: '/Artist/13.jpg',
    note: 'Cold monochrome tension with razor-sharp vocal delivery over sparse drums.',
  },
  {
    id: 'ferver',
    code: 'EP 02',
    title: 'FERVER',
    category: 'EP VISUAL',
    src: '/EP/FERVER.mp4',
    poster: '/Artist/3.webp',
    note: 'High-voltage cadence straight out of the Cagayan de Oro underground.',
  },
  {
    id: 'lost-forever',
    code: 'EP 03',
    title: 'LOST FOREVER',
    category: 'EP VISUAL',
    src: '/EP/LOST%20FOREVER.mp4',
    poster: '/Artist/4.webp',
    note: 'Heavy low-end atmosphere and late-night street storytelling.',
  },
  {
    id: 'midnytd',
    code: 'EP 04',
    title: 'MIDNYTD',
    category: 'EP VISUAL',
    src: '/EP/MIDNYTD.mp4',
    poster: '/Artist/1.webp',
    note: 'After-hours tape cut. Raw, unvarnished, and hypnotic.',
  },
  {
    id: 'reel-1',
    code: 'REEL 01',
    title: 'STREET & STUDIO I',
    category: 'ARTIST REEL',
    src: '/Artist/Artist%20Video%201.mp4',
    poster: '/Artist/14.jpg',
    note: 'Raw backstage motion and late-night Cagayan de Oro cuts.',
  },
  {
    id: 'reel-2',
    code: 'REEL 02',
    title: 'STUDIO & STREET SESSION II',
    category: 'ARTIST REEL',
    src: '/Artist/Artist%20Video%202.mp4',
    poster: '/Artist/16.jpg',
    note: 'Behind the boards and out in CDO 9000.',
  },
  {
    id: 'reel-3',
    code: 'REEL 03',
    title: 'LIVE ENERGY III',
    category: 'ARTIST REEL',
    src: '/Artist/Artist%20Video%203.mp4',
    poster: '/Artist/15.jpg',
    note: 'Crowd check and unfiltered stage presence.',
  },
];

export const LOT_STICKERS: StickerItem[] = [
  {
    id: 'st-bubble-brand',
    label: 'HRLD VICADA Graffiti Tag (Brand)',
    src: '/Typography%20Art/hrld-bubble-brand.png',
    x: 33,
    y: 28,
    width: 340,
    rotate: -6,
    zIndex: 18,
    trackId: 'buhata-ba',
  },
  {
    id: 'st-bubble-white',
    label: 'HRLD VICADA Original Die-Cut',
    src: '/Typography%20Art/hrld-bubble-diecut.png',
    x: 4,
    y: 6,
    width: 285,
    rotate: -11,
    zIndex: 12,
  },
  {
    id: 'st-gothic-crimson',
    label: 'HRLD VICADA Gothic Strip',
    src: '/Typography%20Art/hrld-gothic-crimson.png',
    x: 56,
    y: 8,
    width: 320,
    rotate: 5,
    zIndex: 14,
  },
  {
    id: 'st-gothic-yellow',
    label: 'HRLD VICADA Obsidian Gothic',
    src: '/Typography%20Art/hrld-gothic-yellow.png',
    x: 24,
    y: 68,
    width: 290,
    rotate: -3,
    zIndex: 15,
  },
  {
    id: 'st-7665',
    label: '7665 Official LP',
    src: '/Typography%20Art/sticker-7665-album.svg',
    x: 68,
    y: 34,
    width: 250,
    rotate: 8,
    zIndex: 16,
    trackId: 'new-page',
  },
  {
    id: 'st-cdo',
    label: 'Cagayan de Oro 9000',
    src: '/Typography%20Art/sticker-cdo-9000.svg',
    x: 17,
    y: 34,
    width: 205,
    rotate: -14,
    zIndex: 11,
  },
  {
    id: 'st-vinyl',
    label: '7665 Side A Vinyl',
    src: '/Typography%20Art/sticker-vinyl-disc.svg',
    x: 81,
    y: 54,
    width: 200,
    rotate: 18,
    zIndex: 9,
    trackId: 'butangig-tubig',
  },
  {
    id: 'st-playa',
    label: 'Playa One',
    src: '/Typography%20Art/sticker-playa-one.svg',
    x: 50,
    y: 56,
    width: 265,
    rotate: -7,
    zIndex: 17,
    trackId: 'playa-one',
  },
  {
    id: 'st-buhata',
    label: 'Buhata Ba Pill',
    src: '/Typography%20Art/sticker-buhata-ba.svg',
    x: 2,
    y: 54,
    width: 240,
    rotate: 9,
    zIndex: 13,
    trackId: 'buhata-ba',
  },
  {
    id: 'st-ferver',
    label: 'Ferver Starburst',
    src: '/Typography%20Art/sticker-ferver-ep.svg',
    x: 41,
    y: 4,
    width: 190,
    rotate: 12,
    zIndex: 10,
  },
  {
    id: 'st-cd',
    label: 'HRLD Demo Hologram CD',
    src: '/Typography%20Art/sticker-cd-holo.svg',
    x: 27,
    y: 12,
    width: 180,
    rotate: -19,
    zIndex: 7,
    trackId: 'dali-dali',
  },
  {
    id: 'st-gikan',
    label: 'Gikan Ni Lord',
    src: '/Typography%20Art/sticker-gikan-ni-lord.svg',
    x: 56,
    y: 66,
    width: 235,
    rotate: 6,
    zIndex: 14,
    trackId: 'gikan-ni-lord',
  },
  {
    id: 'st-advisory',
    label: 'CDO Advisory Raw Bars',
    src: '/Typography%20Art/sticker-advisory.svg',
    x: 80,
    y: 8,
    width: 195,
    rotate: -8,
    zIndex: 8,
  },
  {
    id: 'st-midnytd',
    label: 'Midnytd After Hours',
    src: '/Typography%20Art/sticker-midnytd.svg',
    x: 4,
    y: 71,
    width: 235,
    rotate: -4,
    zIndex: 12,
  },
  {
    id: 'st-crown',
    label: 'HRLD Spray Crown',
    src: '/Typography%20Art/sticker-crown-spray.svg',
    x: 52,
    y: 22,
    width: 165,
    rotate: 15,
    zIndex: 9,
  },
  {
    id: 'st-lost',
    label: 'Lost Forever',
    src: '/Typography%20Art/sticker-lost-forever.svg',
    x: 74,
    y: 72,
    width: 225,
    rotate: -9,
    zIndex: 11,
  },
  {
    id: 'st-dina',
    label: 'Di Na Ikaw',
    src: '/Typography%20Art/sticker-di-na-ikaw.svg',
    x: 39,
    y: 48,
    width: 220,
    rotate: 4,
    zIndex: 8,
  },
  {
    id: 'st-mindanao',
    label: 'North Mindanao Underground Rap',
    src: '/Typography%20Art/sticker-mindanao.svg',
    x: 13,
    y: 20,
    width: 240,
    rotate: 7,
    zIndex: 6,
    trackId: 'halugon-tika',
  },
  {
    id: 'st-mind-grind',
    label: 'Mind Your Own Grind CDO',
    src: '/Typography%20Art/sticker-mind-grind.svg',
    x: 6,
    y: 5,
    width: 205,
    rotate: -9,
    zIndex: 18,
    trackId: 'buhata-ba',
  },
  {
    id: 'st-hrld-sessions',
    label: 'HRLD Sessions 7665',
    src: '/Typography%20Art/sticker-hrld-sessions.svg',
    x: 34,
    y: 23,
    width: 215,
    rotate: -6,
    zIndex: 19,
    trackId: 'new-page',
  },
  {
    id: 'st-dbc-park',
    label: 'DBC Park Balubal CDO',
    src: '/Typography%20Art/sticker-dbc-park.svg',
    x: 78,
    y: 28,
    width: 190,
    rotate: 11,
    zIndex: 15,
  },
  {
    id: 'st-cdo-badge',
    label: 'CDO Balubal Expeditions',
    src: '/Typography%20Art/sticker-cdo-badge.svg',
    x: 10,
    y: 44,
    width: 155,
    rotate: -12,
    zIndex: 20,
  },
  {
    id: 'st-hrld-stripes',
    label: 'HRLD Retro Stripes',
    src: '/Typography%20Art/sticker-hrld-stripes.svg',
    x: 56,
    y: 38,
    width: 150,
    rotate: 5,
    zIndex: 21,
  },
  {
    id: 'st-labulab-corp',
    label: 'LAB U LAB Corporation 7665',
    src: '/Typography%20Art/sticker-labulab-corp.svg',
    x: 19,
    y: 53,
    width: 215,
    rotate: -8,
    zIndex: 16,
    trackId: 'gikan-ni-lord',
  },
  {
    id: 'st-ferver-canyon',
    label: 'Ferver Canyon CDO 9000',
    src: '/Typography%20Art/sticker-ferver-canyon.svg',
    x: 45,
    y: 32,
    width: 180,
    rotate: -4,
    zIndex: 17,
  },
  {
    id: 'st-soundwave-surf',
    label: 'Soundwave Surf Club CDO',
    src: '/Typography%20Art/sticker-soundwave-surf.svg',
    x: 64,
    y: 50,
    width: 230,
    rotate: 8,
    zIndex: 22,
    trackId: 'bullet-spray',
  },
  {
    id: 'st-street-trek',
    label: 'Street Trek CDO',
    src: '/Typography%20Art/sticker-street-trek.svg',
    x: 34,
    y: 66,
    width: 195,
    rotate: 3,
    zIndex: 20,
    trackId: 'halugon-tika',
  },
  {
    id: 'st-vicada-clouds',
    label: 'Vicada Dreamin In The Clouds',
    src: '/Typography%20Art/sticker-vicada-clouds.svg',
    x: 59,
    y: 74,
    width: 235,
    rotate: -5,
    zIndex: 21,
    trackId: 'playa-one',
  },
];

export const ARTIST_GALLERY: PhotoItem[] = [
  {
    id: 'p16',
    src: '/Artist/16.jpg',
    caption: 'Yellow & Emerald, Hiatus Session CDO',
    span: 'md:col-span-5 md:row-span-2',
    aspect: 'aspect-[4/5]',
  },
  {
    id: 'p13',
    src: '/Artist/13.jpg',
    caption: 'High-Angle Monochrome, Night Circuit',
    span: 'md:col-span-4 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    id: 'p1',
    src: '/Artist/1.webp',
    caption: 'Flash Study I, Braids & Track Jacket',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    id: 'p3',
    src: '/Artist/3.webp',
    caption: 'Concrete Overhead, 7665 Era',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    id: 'p15',
    src: '/Artist/15.jpg',
    caption: 'Gold Jersey Study, Industrial Steel',
    span: 'md:col-span-4 md:row-span-2',
    aspect: 'aspect-[4/5]',
  },
  {
    id: 'p4',
    src: '/Artist/4.webp',
    caption: 'After Midnight, Street Flash',
    span: 'md:col-span-5 md:row-span-1',
    aspect: 'aspect-[16/10]',
  },
  {
    id: 'p2',
    src: '/Artist/2.webp',
    caption: 'Raw Portrait II',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    id: 'p6',
    src: '/Artist/6.webp',
    caption: 'Underground Tape Frame',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    id: 'p14',
    src: '/Artist/14.jpg',
    caption: 'CDO 9000 Press Frame',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    id: 'p12',
    src: '/Artist/12.jpg',
    caption: 'Late Session Still',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
];

export const STREAMING_LINKS = [
  {
    label: 'SPOTIFY',
    split: ['SP', 'OTIFY'],
    href: 'https://open.spotify.com/artist/7xFKpb6C0ucgtBkfyKF4Mj?si=cN3r-_LkRLC3AMFvN56cZQ',
  },
  {
    label: 'APPLE MUSIC',
    split: ['APP', 'LE'],
    href: 'https://music.apple.com/us/artist/hrld-vicada/1763224500',
  },
  {
    label: 'YOUTUBE',
    split: ['YOUT', 'UBE'],
    href: 'https://www.youtube.com/@HRLDVICADA',
  },
  {
    label: 'SOUNDCLOUD',
    split: ['SOUND', 'CLOUD'],
    href: 'https://on.soundcloud.com/fTFnfc6tZuXZeeMUHR',
  },
];
