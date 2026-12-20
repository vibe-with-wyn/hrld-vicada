import React from 'react';
import { AlertTriangle, Plus } from 'lucide-react';
import { PhotoItem, PortfolioData, StickerItem, VideoItem, flattenTracks } from '../../data/catalog';
import {
  GALLERY_MAX_FRAMES,
  GALLERY_MAX_PAGES,
  SOFT_WARN_COUNTS,
  TEXT_LIMITS,
} from '../../data/portalLimits';
import {
  FieldInput,
  FieldSelect,
  FieldTextarea,
  PortalMode,
  ReorderControls,
  SectionCard,
  UploadAssetButton,
} from './PortalPrimitives';

function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[idx], copy[target]] = [copy[target], copy[idx]];
  return copy;
}

export const LiveAndMvsTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const updateVideos = (nextVideos: VideoItem[]) => {
    onChange({ ...draft, videos: nextVideos });
  };

  const addVideo = () => {
    const codeNum = String(draft.videos.length + 1).padStart(2, '0');
    updateVideos([
      ...draft.videos,
      {
        id: `vid-${Date.now()}`,
        code: `CUT // ${codeNum}`,
        title: 'NEW VISUAL CUT',
        category: 'MV CLIP',
        src: '',
        poster: '/Artist/13.jpg',
        note: 'Official HRLD Vicada visual session.',
      },
    ]);
  };

  return (
    <SectionCard
      title={`Performance & Music Videos (${draft.videos.length})`}
      subtitle="Upload 16s-30s trimmed clips (<= 15 MB). Longer videos automatically open the trimmer."
      action={
        <button
          type="button"
          onClick={addVideo}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:bg-[#fde047] transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Video Clip</span>
        </button>
      }
    >
      {draft.videos.length > SOFT_WARN_COUNTS.videos && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#FACC15]/35 bg-[#FACC15]/10 px-4 py-2.5 text-xs text-[#FACC15]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {draft.videos.length} clips exceeds the recommended {SOFT_WARN_COUNTS.videos} clips for light background preloading.
          </span>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3.5">
        <FieldInput
          label="Section Heading"
          value={draft.site.visualsSection.sectionTitle}
          onChange={(v) =>
            onChange({
              ...draft,
              site: {
                ...draft.site,
                visualsSection: { ...draft.site.visualsSection, sectionTitle: v },
              },
            })
          }
        />
        <FieldInput
          label="Corner Tag"
          value={draft.site.visualsSection.voidTag}
          onChange={(v) =>
            onChange({
              ...draft,
              site: {
                ...draft.site,
                visualsSection: { ...draft.site.visualsSection, voidTag: v },
              },
            })
          }
        />
        <FieldInput
          label="All Tab Label"
          value={draft.site.visualsSection.allTabLabel}
          onChange={(v) =>
            onChange({
              ...draft,
              site: {
                ...draft.site,
                visualsSection: { ...draft.site.visualsSection, allTabLabel: v },
              },
            })
          }
        />
        <FieldInput
          label="MV Tab Label"
          value={draft.site.visualsSection.mvTabLabel}
          onChange={(v) =>
            onChange({
              ...draft,
              site: {
                ...draft.site,
                visualsSection: { ...draft.site.visualsSection, mvTabLabel: v },
              },
            })
          }
        />
        <FieldInput
          label="Live Tab Label"
          value={draft.site.visualsSection.liveTabLabel}
          onChange={(v) =>
            onChange({
              ...draft,
              site: {
                ...draft.site,
                visualsSection: { ...draft.site.visualsSection, liveTabLabel: v },
              },
            })
          }
        />
      </div>

      <div className="space-y-4">
        {draft.videos.map((video, idx) => (
          <div
            key={video.id}
            className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono-tech text-xs font-bold text-[#FACC15]">
                {video.code} · {video.title}
              </span>
              <ReorderControls
                index={idx}
                total={draft.videos.length}
                onMove={(dir) => updateVideos(moveItem(draft.videos, idx, dir))}
                onDelete={() => updateVideos(draft.videos.filter((_, i) => i !== idx))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FieldInput
                label="Title"
                value={video.title}
                onChange={(v) =>
                  updateVideos(draft.videos.map((x, i) => (i === idx ? { ...x, title: v } : x)))
                }
              />
              <FieldInput
                label="Code"
                value={video.code}
                onChange={(v) =>
                  updateVideos(draft.videos.map((x, i) => (i === idx ? { ...x, code: v } : x)))
                }
              />
              <FieldSelect
                label="Category"
                value={video.category}
                options={[
                  { value: 'MV CLIP', label: 'MV CLIP' },
                  { value: 'LIVE PERFORMANCE', label: 'LIVE PERFORMANCE' },
                ]}
                onChange={(v) =>
                  updateVideos(
                    draft.videos.map((x, i) =>
                      i === idx ? { ...x, category: v as VideoItem['category'] } : x
                    )
                  )
                }
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="flex items-end gap-2.5">
                <div className="flex-1">
                  <FieldInput
                    label="Clip Video URL (16s-30s)"
                    value={video.src}
                    onChange={(v) =>
                      updateVideos(draft.videos.map((x, i) => (i === idx ? { ...x, src: v } : x)))
                    }
                  />
                </div>
                <UploadAssetButton
                  label="Video"
                  accept="video/mp4,video/*"
                  mode={mode}
                  folder="videos"
                  posterFolder="video-posters"
                  optimizeImage={false}
                  onError={onError}
                  onUploaded={(url, _dur, posterUrl) =>
                    updateVideos(
                      draft.videos.map((x, i) =>
                        i === idx
                          ? { ...x, src: url, poster: posterUrl || x.poster }
                          : x
                      )
                    )
                  }
                />
              </div>

              <div className="flex items-end gap-2.5">
                <div className="flex-1">
                  <FieldInput
                    label="Poster Image URL"
                    value={video.poster}
                    onChange={(v) =>
                      updateVideos(
                        draft.videos.map((x, i) => (i === idx ? { ...x, poster: v } : x))
                      )
                    }
                  />
                </div>
                <UploadAssetButton
                  label="Poster"
                  accept="image/*"
                  mode={mode}
                  folder="video-posters"
                  onError={onError}
                  onUploaded={(url) =>
                    updateVideos(
                      draft.videos.map((x, i) => (i === idx ? { ...x, poster: url } : x))
                    )
                  }
                />
              </div>
            </div>

            <FieldTextarea
              label="Caption Note"
              rows={2}
              value={video.note}
              maxLength={TEXT_LIMITS.note}
              onChange={(v) =>
                updateVideos(draft.videos.map((x, i) => (i === idx ? { ...x, note: v } : x)))
              }
            />
          </div>
        ))}
      </div>
    </SectionCard>
  );
};

export const GalleryAndStickersTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const allTracks = flattenTracks(draft);

  const updateGallery = (next: PhotoItem[]) => onChange({ ...draft, gallery: next });
  const updateStickers = (next: StickerItem[]) => onChange({ ...draft, stickers: next });

  const galleryAtCap = draft.gallery.length >= GALLERY_MAX_FRAMES;

  return (
    <div className="space-y-6">
      <SectionCard
        title={`Press & Street Frames (${draft.gallery.length}/${GALLERY_MAX_FRAMES})`}
        subtitle={`Limited to ${GALLERY_MAX_PAGES} gallery pages (${GALLERY_MAX_FRAMES} frames max). Images auto-convert to lightweight WebP.`}
        action={
          <button
            type="button"
            disabled={galleryAtCap}
            onClick={() =>
              updateGallery([
                ...draft.gallery,
                {
                  id: `p-${Date.now()}`,
                  src: '/Artist/14.jpg',
                  caption: 'New Press Frame',
                  span: 'md:col-span-4 md:row-span-1',
                  aspect: 'aspect-square',
                  objectPos: 'object-center',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:bg-[#fde047] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{galleryAtCap ? `Max ${GALLERY_MAX_FRAMES} Frames Reached` : 'Add Photo'}</span>
          </button>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Section Title"
            value={draft.site.gallerySection.sectionTitle}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  gallerySection: { ...draft.site.gallerySection, sectionTitle: v },
                },
              })
            }
          />
          <FieldInput
            label="Subtitle"
            value={draft.site.gallerySection.subtitle}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  gallerySection: { ...draft.site.gallerySection, subtitle: v },
                },
              })
            }
          />
        </div>

        <div className="space-y-4">
          {draft.gallery.map((photo, idx) => (
            <div
              key={photo.id}
              className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {photo.src && (
                    <img
                      src={photo.src}
                      alt={photo.caption}
                      className="h-10 w-10 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <span className="truncate font-mono-tech text-xs font-bold text-[#FACC15]">
                    {photo.caption || `Frame ${idx + 1}`}
                  </span>
                </div>
                <ReorderControls
                  index={idx}
                  total={draft.gallery.length}
                  onMove={(dir) => updateGallery(moveItem(draft.gallery, idx, dir))}
                  onDelete={() => updateGallery(draft.gallery.filter((_, i) => i !== idx))}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="flex-1">
                  <FieldInput
                    label="Image URL"
                    value={photo.src}
                    onChange={(v) =>
                      updateGallery(
                        draft.gallery.map((p, i) => (i === idx ? { ...p, src: v } : p))
                      )
                    }
                  />
                </div>
                <UploadAssetButton
                  label="Upload Photo"
                  accept="image/*"
                  mode={mode}
                  folder="gallery"
                  onError={onError}
                  onUploaded={(url) =>
                    updateGallery(
                      draft.gallery.map((p, i) => (i === idx ? { ...p, src: url } : p))
                    )
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <FieldInput
                  label="Caption"
                  value={photo.caption}
                  onChange={(v) =>
                    updateGallery(
                      draft.gallery.map((p, i) => (i === idx ? { ...p, caption: v } : p))
                    )
                  }
                />
                <FieldInput
                  label="Grid Span Class"
                  value={photo.span}
                  onChange={(v) =>
                    updateGallery(
                      draft.gallery.map((p, i) => (i === idx ? { ...p, span: v } : p))
                    )
                  }
                />
                <FieldInput
                  label="Aspect Class"
                  value={photo.aspect}
                  onChange={(v) =>
                    updateGallery(
                      draft.gallery.map((p, i) => (i === idx ? { ...p, aspect: v } : p))
                    )
                  }
                />
                <FieldInput
                  label="Crop Position"
                  value={photo.objectPos ?? 'object-center'}
                  onChange={(v) =>
                    updateGallery(
                      draft.gallery.map((p, i) => (i === idx ? { ...p, objectPos: v } : p))
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title={`Sticker Wall Artwork (${draft.stickers.length})`}
        subtitle="Upload vector SVGs or transparent PNGs (<= 1 MB). SVGs stay vector automatically."
        action={
          <button
            type="button"
            onClick={() =>
              updateStickers([
                ...draft.stickers,
                {
                  id: `stk-${Date.now()}`,
                  label: 'New Slap Sticker',
                  src: '/Typography%20Art/hrld-bubble-diecut.png',
                  x: 36,
                  y: 34,
                  width: 240,
                  rotate: -4,
                  zIndex: 18,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:bg-[#fde047] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Sticker</span>
          </button>
        }
      >
        {draft.stickers.length > SOFT_WARN_COUNTS.stickers && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-[#FACC15]/35 bg-[#FACC15]/10 px-4 py-2.5 text-xs text-[#FACC15]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {draft.stickers.length} stickers exceeds recommended {SOFT_WARN_COUNTS.stickers} stickers on the draggable board.
            </span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FieldInput
            label="Section Title"
            value={draft.site.stickerWallSection.sectionTitle}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  stickerWallSection: { ...draft.site.stickerWallSection, sectionTitle: v },
                },
              })
            }
          />
          <FieldInput
            label="Helper Text"
            value={draft.site.stickerWallSection.helperText}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  stickerWallSection: { ...draft.site.stickerWallSection, helperText: v },
                },
              })
            }
          />
          <FieldInput
            label="Background Tagline"
            value={draft.site.stickerWallSection.bgTagline}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  stickerWallSection: { ...draft.site.stickerWallSection, bgTagline: v },
                },
              })
            }
          />
        </div>

        <div className="space-y-4">
          {draft.stickers.map((stk, idx) => (
            <div
              key={stk.id}
              className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono-tech text-xs font-bold text-[#FACC15]">
                  {stk.label}
                </span>
                <ReorderControls
                  index={idx}
                  total={draft.stickers.length}
                  onMove={(dir) => updateStickers(moveItem(draft.stickers, idx, dir))}
                  onDelete={() => updateStickers(draft.stickers.filter((_, i) => i !== idx))}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="flex-1">
                  <FieldInput
                    label="Sticker Image URL (SVG or PNG)"
                    value={stk.src}
                    onChange={(v) =>
                      updateStickers(
                        draft.stickers.map((s, i) => (i === idx ? { ...s, src: v } : s))
                      )
                    }
                  />
                </div>
                <UploadAssetButton
                  label="Upload Sticker"
                  accept="image/*,.svg"
                  mode={mode}
                  folder="stickers"
                  onError={onError}
                  onUploaded={(url) =>
                    updateStickers(
                      draft.stickers.map((s, i) => (i === idx ? { ...s, src: url } : s))
                    )
                  }
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <div className="col-span-2">
                  <FieldInput
                    label="Label"
                    value={stk.label}
                    onChange={(v) =>
                      updateStickers(
                        draft.stickers.map((s, i) => (i === idx ? { ...s, label: v } : s))
                      )
                    }
                  />
                </div>
                <FieldInput
                  label="X (%)"
                  type="number"
                  value={String(stk.x)}
                  onChange={(v) =>
                    updateStickers(
                      draft.stickers.map((s, i) => (i === idx ? { ...s, x: Number(v) || 0 } : s))
                    )
                  }
                />
                <FieldInput
                  label="Y (%)"
                  type="number"
                  value={String(stk.y)}
                  onChange={(v) =>
                    updateStickers(
                      draft.stickers.map((s, i) => (i === idx ? { ...s, y: Number(v) || 0 } : s))
                    )
                  }
                />
                <FieldInput
                  label="Width (px)"
                  type="number"
                  value={String(stk.width)}
                  onChange={(v) =>
                    updateStickers(
                      draft.stickers.map((s, i) =>
                        i === idx ? { ...s, width: Number(v) || 200 } : s
                      )
                    )
                  }
                />
                <FieldInput
                  label="Rotate (deg)"
                  type="number"
                  value={String(stk.rotate)}
                  onChange={(v) =>
                    updateStickers(
                      draft.stickers.map((s, i) =>
                        i === idx ? { ...s, rotate: Number(v) || 0 } : s
                      )
                    )
                  }
                />
              </div>

              <FieldSelect
                label="Linked Track on Double-Click (Optional)"
                value={stk.trackId ?? ''}
                options={[
                  { value: '', label: 'None (decorative sticker only)' },
                  ...allTracks.map((t) => ({ value: t.id, label: `${t.title} (${t.album})` })),
                ]}
                onChange={(v) =>
                  updateStickers(
                    draft.stickers.map((s, i) =>
                      i === idx ? { ...s, trackId: v || undefined } : s
                    )
                  )
                }
              />
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
};
