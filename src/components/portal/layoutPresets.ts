export interface GalleryLayoutPreset {
  key: string;
  label: string;
  span: string;
  aspect: string;
}

export const GALLERY_LAYOUT_PRESETS: GalleryLayoutPreset[] = [
  {
    key: 'square',
    label: 'Square Tile (Standard)',
    span: 'md:col-span-4 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    key: 'small-square',
    label: 'Small Square (Compact)',
    span: 'md:col-span-3 md:row-span-1',
    aspect: 'aspect-square',
  },
  {
    key: 'portrait-tall',
    label: 'Tall Portrait Highlight',
    span: 'md:col-span-5 md:row-span-2',
    aspect: 'aspect-[4/5]',
  },
  {
    key: 'wide',
    label: 'Wide Cinema Frame (16:9)',
    span: 'md:col-span-6 md:row-span-1',
    aspect: 'aspect-[16/9]',
  },
  {
    key: 'landscape',
    label: 'Classic Landscape (4:3)',
    span: 'md:col-span-6 md:row-span-1',
    aspect: 'aspect-[4/3]',
  },
];

export const PHOTO_FOCUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'object-center', label: 'Center' },
  { value: 'object-top', label: 'Top (Face)' },
  { value: 'object-[50%_75%]', label: 'Lower Body' },
  { value: 'object-bottom', label: 'Bottom' },
];

export function resolveGalleryPresetKey(span: string, aspect: string): string {
  const match = GALLERY_LAYOUT_PRESETS.find(
    (p) => p.span === span && p.aspect === aspect
  );
  return match ? match.key : 'custom';
}

export function getPhotoFocusOptionsWithFallback(current: string | undefined) {
  const val = current || 'object-center';
  if (PHOTO_FOCUS_OPTIONS.some((o) => o.value === val)) {
    return PHOTO_FOCUS_OPTIONS;
  }
  return [...PHOTO_FOCUS_OPTIONS, { value: val, label: `Custom (${val})` }];
}
