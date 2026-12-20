import React, { useState } from 'react';
import { Disc3, Plus } from 'lucide-react';
import {
  PlaceholderReleaseItem,
  PortfolioData,
  ReleaseMetaItem,
  ReleaseType,
  TrackItem,
} from '../../data/catalog';
import {
  FieldInput,
  FieldSelect,
  PortalMode,
  ReorderControls,
  SectionCard,
  UploadAssetButton,
} from './PortalPrimitives';
import { TEXT_LIMITS } from '../../data/portalLimits';
import { getPhotoFocusOptionsWithFallback } from './layoutPresets';

const CORE_COLLECTION_KEYS: Record<string, 'album7665' | 'switchAlbum' | 'ep'> = {
  '7665 ALBUM': 'album7665',
  'SWITCH ALBUM': 'switchAlbum',
  'HRLD EP': 'ep',
};

function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[idx], copy[target]] = [copy[target], copy[idx]];
  return copy;
}

function getTracksForRelease(tracks: PortfolioData['tracks'], albumKey: string): TrackItem[] {
  const coreKey = CORE_COLLECTION_KEYS[albumKey];
  if (coreKey) return tracks[coreKey];
  return tracks.collections?.[albumKey] ?? [];
}

function setTracksForRelease(
  tracks: PortfolioData['tracks'],
  albumKey: string,
  nextList: TrackItem[]
): PortfolioData['tracks'] {
  const renumbered = nextList.map((item, idx) => ({
    ...item,
    number: String(idx + 1).padStart(2, '0'),
  }));
  const coreKey = CORE_COLLECTION_KEYS[albumKey];
  if (coreKey) {
    return { ...tracks, [coreKey]: renumbered };
  }
  return {
    ...tracks,
    collections: {
      ...(tracks.collections ?? {}),
      [albumKey]: renumbered,
    },
  };
}

export const TracksAndReleasesTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const [selectedId, setSelectedId] = useState<string>(
    () => draft.releases[0]?.id ?? 'SINGLES'
  );

  const isSinglesSelected =
    selectedId === 'SINGLES' || !draft.releases.some((r) => r.id === selectedId);
  const activeRelease = !isSinglesSelected
    ? draft.releases.find((r) => r.id === selectedId)
    : undefined;
  const activeReleaseIdx = activeRelease
    ? draft.releases.findIndex((r) => r.id === activeRelease.id)
    : -1;

  const activeTracks: TrackItem[] = activeRelease
    ? getTracksForRelease(draft.tracks, activeRelease.albumKey)
    : draft.tracks.singles;

  const updateActiveTracks = (nextList: TrackItem[]) => {
    if (activeRelease) {
      onChange({
        ...draft,
        tracks: setTracksForRelease(draft.tracks, activeRelease.albumKey, nextList),
      });
      return;
    }
    const renumbered = nextList.map((item, idx) => ({
      ...item,
      number: String(idx + 1).padStart(2, '0'),
    }));
    onChange({
      ...draft,
      tracks: { ...draft.tracks, singles: renumbered },
    });
  };

  const addNewReleaseProject = (type: 'ALBUM' | 'EP') => {
    const count = draft.releases.filter((r) => r.releaseType === type).length + 1;
    const baseTitle = type === 'EP' ? `NEW EP ${count}` : `NEW ALBUM ${count}`;
    let uniqueKey = `${baseTitle} (${Date.now().toString().slice(-4)})`;
    while (CORE_COLLECTION_KEYS[uniqueKey] || draft.releases.some((r) => r.albumKey === uniqueKey)) {
      uniqueKey = `${baseTitle} ${Math.floor(Math.random() * 100)}`;
    }

    const nextRelease: ReleaseMetaItem = {
      id: `release-${Date.now()}`,
      title: baseTitle,
      releaseType: type,
      albumKey: uniqueKey,
      coverSrc: '/Artist/14.jpg',
      coverPos: 'object-center',
    };

    onChange({
      ...draft,
      releases: [...draft.releases, nextRelease],
      tracks: {
        ...draft.tracks,
        collections: {
          ...(draft.tracks.collections ?? {}),
          [uniqueKey]: [],
        },
      },
    });
    setSelectedId(nextRelease.id);
  };

  const addTrack = () => {
    const num = String(activeTracks.length + 1).padStart(2, '0');
    const nextTrack: TrackItem = {
      id: `track-${Date.now()}`,
      number: num,
      title: 'NEW TRACK',
      album: activeRelease ? activeRelease.albumKey : 'SINGLE DROP',
      releaseType: activeRelease ? activeRelease.releaseType : 'SINGLE',
      src: '',
      duration: '2:45',
      vibe: 'CDO 9000',
      ...(activeRelease ? {} : { coverSrc: '/Artist/14.jpg' }),
    };
    updateActiveTracks([...activeTracks, nextTrack]);
  };

  const updateActiveRelease = (patch: Partial<ReleaseMetaItem>) => {
    if (!activeRelease) return;

    const oldKey = activeRelease.albumKey;
    const isCore = Boolean(CORE_COLLECTION_KEYS[oldKey]);
    const nextTitle = patch.title ?? activeRelease.title;
    const nextType = patch.releaseType ?? activeRelease.releaseType;

    // Keep core album keys intact; for custom albums, sync albumKey when requested
    const nextKey = !isCore && patch.albumKey ? patch.albumKey : oldKey;

    const nextReleases = draft.releases.map((rel) =>
      rel.id === activeRelease.id
        ? { ...rel, ...patch, title: nextTitle, releaseType: nextType, albumKey: nextKey }
        : rel
    );

    let nextTracks = draft.tracks;
    if (patch.releaseType || nextKey !== oldKey) {
      const existing = getTracksForRelease(draft.tracks, oldKey).map((t) => ({
        ...t,
        album: nextKey,
        releaseType: nextType,
      }));
      if (nextKey !== oldKey && !isCore) {
        const restCollections = { ...(draft.tracks.collections ?? {}) };
        delete restCollections[oldKey];
        nextTracks = {
          ...draft.tracks,
          collections: {
            ...restCollections,
            [nextKey]: existing,
          },
        };
      } else {
        nextTracks = setTracksForRelease(draft.tracks, oldKey, existing);
      }
    }

    onChange({
      ...draft,
      releases: nextReleases,
      tracks: nextTracks,
    });
  };

  const deleteActiveRelease = () => {
    if (!activeRelease) return;
    const remaining = draft.releases.filter((r) => r.id !== activeRelease.id);
    const oldKey = activeRelease.albumKey;
    const nextCollections = { ...(draft.tracks.collections ?? {}) };
    if (!CORE_COLLECTION_KEYS[oldKey]) {
      delete nextCollections[oldKey];
    }
    onChange({
      ...draft,
      releases: remaining,
      tracks: {
        ...draft.tracks,
        ...(CORE_COLLECTION_KEYS[oldKey]
          ? { [CORE_COLLECTION_KEYS[oldKey]]: [] }
          : {}),
        collections: nextCollections,
      },
    });
    setSelectedId(remaining[0]?.id ?? 'SINGLES');
  };

  const moveActiveRelease = (dir: -1 | 1) => {
    if (activeReleaseIdx < 0) return;
    onChange({
      ...draft,
      releases: moveItem(draft.releases, activeReleaseIdx, dir),
    });
  };

  const updatePlaceholders = (nextPlaceholders: PlaceholderReleaseItem[]) => {
    onChange({ ...draft, placeholderReleases: nextPlaceholders });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Albums, EPs, Singles & Tracklists"
        subtitle="Create new Albums or EPs, upload cover artwork, and add MP3/WAV tracks with independent 01..N numbering."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addNewReleaseProject('ALBUM')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FACC15]/50 bg-[#0D4F2B]/65 px-4 py-2 font-mono-tech text-xs font-bold text-[#FACC15] hover:bg-[#0D4F2B] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Album</span>
            </button>
            <button
              type="button"
              onClick={() => addNewReleaseProject('EP')}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#0B0C0E] px-4 py-2 font-mono-tech text-xs font-bold text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New EP</span>
            </button>
            <button
              type="button"
              onClick={addTrack}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:bg-[#fde047] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                Add {activeRelease ? `Track to ${activeRelease.title}` : 'Single'}
              </span>
            </button>
          </div>
        }
      >
        {/* Collection Switcher Pills */}
        <div className="flex flex-wrap gap-2">
          {draft.releases.map((rel) => {
            const count = getTracksForRelease(draft.tracks, rel.albumKey).length;
            const active = activeRelease?.id === rel.id;
            return (
              <button
                key={rel.id}
                type="button"
                onClick={() => setSelectedId(rel.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0D4F2B] text-[#FACC15] border border-[#22C55E]/60 font-bold'
                    : 'bg-[#0B0C0E] text-white/70 border border-white/10 hover:text-white'
                }`}
              >
                <Disc3 className="h-3.5 w-3.5" />
                <span>
                  {rel.title} ({rel.releaseType} · {count})
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedId('SINGLES')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
              isSinglesSelected
                ? 'bg-[#0D4F2B] text-[#FACC15] border border-[#22C55E]/60 font-bold'
                : 'bg-[#0B0C0E] text-white/70 border border-white/10 hover:text-white'
            }`}
          >
            <span>SINGLES ({draft.tracks.singles.length})</span>
          </button>
        </div>

        {/* Release Artwork & Metadata Card when viewing an Album / EP */}
        {activeRelease && (
          <div className="rounded-2xl border border-[#22C55E]/30 bg-[#0B0C0E]/85 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {activeRelease.coverSrc && (
                  <img
                    src={activeRelease.coverSrc}
                    alt={activeRelease.title}
                    className="h-12 w-12 rounded-xl object-cover border border-white/15 shrink-0"
                  />
                )}
                <div>
                  <span className="font-mono-tech text-[10px] font-bold tracking-[0.18em] text-[#22C55E] uppercase">
                    SELECTED {activeRelease.releaseType}
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#F4F3EF]">
                    {activeRelease.title}
                  </h3>
                </div>
              </div>

              <ReorderControls
                index={activeReleaseIdx}
                total={draft.releases.length}
                onMove={moveActiveRelease}
                onDelete={deleteActiveRelease}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FieldInput
                label="Album / EP Title"
                value={activeRelease.title}
                maxLength={TEXT_LIMITS.short}
                onChange={(v) => updateActiveRelease({ title: v })}
              />
              <FieldSelect
                label="Release Type"
                value={activeRelease.releaseType}
                options={[
                  { value: 'ALBUM', label: 'ALBUM' },
                  { value: 'EP', label: 'EP' },
                ]}
                onChange={(v) => updateActiveRelease({ releaseType: v as ReleaseType })}
              />
              <FieldSelect
                label="Cover Focus"
                value={activeRelease.coverPos ?? 'object-center'}
                options={getPhotoFocusOptionsWithFallback(activeRelease.coverPos)}
                onChange={(v) => updateActiveRelease({ coverPos: v })}
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <div className="flex-1">
                <FieldInput
                  label="Release Cover Artwork URL"
                  type="url"
                  value={activeRelease.coverSrc}
                  maxLength={TEXT_LIMITS.url}
                  onChange={(v) => updateActiveRelease({ coverSrc: v })}
                />
              </div>
              <UploadAssetButton
                label="Upload Cover"
                accept="image/*"
                mode={mode}
                folder="covers"
                onError={onError}
                onUploaded={(url) => updateActiveRelease({ coverSrc: url })}
              />
            </div>
          </div>
        )}

        {/* Track Rows for the Selected Album / EP / Singles */}
        {activeTracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#0B0C0E]/50 p-6 text-center">
            <p className="text-sm text-white/65">
              No tracks in {activeRelease ? activeRelease.title : 'Singles'} yet. Click{' '}
              <span className="text-[#FACC15] font-semibold">
                Add {activeRelease ? `Track to ${activeRelease.title}` : 'Single'}
              </span>{' '}
              above to upload your first track.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {activeTracks.map((track, idx) => (
              <div
                key={track.id}
                className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-tech text-xs font-bold text-[#FACC15]">
                      #{track.number} · {track.title || 'Untitled Track'}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[10px] ${
                        track.src
                          ? 'bg-[#0D4F2B]/70 text-[#22C55E]'
                          : 'bg-[#FACC15]/15 text-[#FACC15]'
                      }`}
                    >
                      {track.src ? 'Audio Ready' : 'Needs Audio'}
                    </span>
                  </div>
                  <ReorderControls
                    index={idx}
                    total={activeTracks.length}
                    onMove={(dir) => updateActiveTracks(moveItem(activeTracks, idx, dir))}
                    onDelete={() =>
                      updateActiveTracks(activeTracks.filter((_, i) => i !== idx))
                    }
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <FieldInput
                    label="Track Title"
                    value={track.title}
                    maxLength={TEXT_LIMITS.short}
                    onChange={(v) =>
                      updateActiveTracks(
                        activeTracks.map((t, i) => (i === idx ? { ...t, title: v } : t))
                      )
                    }
                  />
                  <FieldInput
                    label="Length (m:ss)"
                    hint="Auto-fills on upload"
                    value={track.duration}
                    maxLength={16}
                    onChange={(v) =>
                      updateActiveTracks(
                        activeTracks.map((t, i) => (i === idx ? { ...t, duration: v } : t))
                      )
                    }
                  />
                  <FieldInput
                    label="Vibe / Tag"
                    value={track.vibe}
                    maxLength={TEXT_LIMITS.short}
                    onChange={(v) =>
                      updateActiveTracks(
                        activeTracks.map((t, i) => (i === idx ? { ...t, vibe: v } : t))
                      )
                    }
                  />
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                  <div className="flex-1">
                    <FieldInput
                      label="Audio File URL"
                      type="url"
                      value={track.src}
                      maxLength={TEXT_LIMITS.url}
                      placeholder="https://... or /Albums/..."
                      onChange={(v) =>
                        updateActiveTracks(
                          activeTracks.map((t, i) => (i === idx ? { ...t, src: v } : t))
                        )
                      }
                    />
                  </div>
                  <UploadAssetButton
                    label="Upload Audio"
                    accept="audio/*"
                    mode={mode}
                    folder="audio"
                    optimizeImage={false}
                    onError={onError}
                    onUploaded={(url, detectedDuration) =>
                      updateActiveTracks(
                        activeTracks.map((t, i) =>
                          i === idx
                            ? { ...t, src: url, duration: detectedDuration || t.duration }
                            : t
                        )
                      )
                    }
                  />
                </div>

                {track.src && (
                  <audio
                    controls
                    preload="none"
                    src={track.src}
                    aria-label={`Preview ${track.title}`}
                    className="h-8 w-full max-w-sm opacity-90"
                  />
                )}

                {isSinglesSelected && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end pt-1">
                    <div className="sm:col-span-9 flex items-end gap-3">
                      {track.coverSrc && (
                        <img
                          src={track.coverSrc}
                          alt={track.title}
                          className="h-10 w-10 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                      )}
                      <div className="flex-1">
                        <FieldInput
                          label="Single Cover Image URL"
                          type="url"
                          value={track.coverSrc ?? ''}
                          maxLength={TEXT_LIMITS.url}
                          placeholder="/Artist/14.jpg"
                          onChange={(v) =>
                            updateActiveTracks(
                              activeTracks.map((t, i) => (i === idx ? { ...t, coverSrc: v } : t))
                            )
                          }
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <UploadAssetButton
                        label="Upload Cover"
                        accept="image/*"
                        mode={mode}
                        folder="covers"
                        onError={onError}
                        onUploaded={(url) =>
                          updateActiveTracks(
                            activeTracks.map((t, i) => (i === idx ? { ...t, coverSrc: url } : t))
                          )
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Releases Section Labels & Placeholders"
        subtitle="Customize section heading, filter tab labels, and upcoming wheel preview cards."
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
          <FieldInput
            label="Section Title"
            value={draft.site.releasesSection.sectionTitle}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  releasesSection: { ...draft.site.releasesSection, sectionTitle: v },
                },
              })
            }
          />
          <FieldInput
            label="Album Tab"
            value={draft.site.releasesSection.albumTabLabel}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  releasesSection: { ...draft.site.releasesSection, albumTabLabel: v },
                },
              })
            }
          />
          <FieldInput
            label="EP Tab"
            value={draft.site.releasesSection.epTabLabel}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  releasesSection: { ...draft.site.releasesSection, epTabLabel: v },
                },
              })
            }
          />
          <FieldInput
            label="Single Tab"
            value={draft.site.releasesSection.singleTabLabel}
            onChange={(v) =>
              onChange({
                ...draft,
                site: {
                  ...draft.site,
                  releasesSection: { ...draft.site.releasesSection, singleTabLabel: v },
                },
              })
            }
          />
        </div>

        <details className="rounded-2xl border border-white/10 bg-[#0B0C0E]/55 p-4">
          <summary className="cursor-pointer font-mono-tech text-xs font-bold tracking-wider text-white/75 hover:text-[#FACC15]">
            UPCOMING SLOTS — TEMPORARY PREVIEWS ({draft.placeholderReleases.length})
          </summary>
          <div className="mt-4 space-y-3">
            {draft.placeholderReleases.map((ph, idx) => (
              <div
                key={ph.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end border-t border-white/10 pt-3"
              >
                <div className="sm:col-span-3">
                  <FieldInput
                    label="Title"
                    value={ph.title}
                    onChange={(v) =>
                      updatePlaceholders(
                        draft.placeholderReleases.map((p, i) => (i === idx ? { ...p, title: v } : p))
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldInput
                    label="Slot Code"
                    value={ph.slotCode}
                    onChange={(v) =>
                      updatePlaceholders(
                        draft.placeholderReleases.map((p, i) =>
                          i === idx ? { ...p, slotCode: v } : p
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-4">
                  <FieldInput
                    label="Cover Image URL"
                    value={ph.coverSrc}
                    onChange={(v) =>
                      updatePlaceholders(
                        draft.placeholderReleases.map((p, i) =>
                          i === idx ? { ...p, coverSrc: v } : p
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-3 flex items-center justify-end gap-2">
                  <UploadAssetButton
                    label="Image"
                    accept="image/*"
                    mode={mode}
                    folder="placeholders"
                    onError={onError}
                    onUploaded={(url) =>
                      updatePlaceholders(
                        draft.placeholderReleases.map((p, i) =>
                          i === idx ? { ...p, coverSrc: url } : p
                        )
                      )
                    }
                  />
                  <ReorderControls
                    index={idx}
                    total={draft.placeholderReleases.length}
                    onMove={(dir) =>
                      updatePlaceholders(moveItem(draft.placeholderReleases, idx, dir))
                    }
                    onDelete={() =>
                      updatePlaceholders(draft.placeholderReleases.filter((_, i) => i !== idx))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </details>
      </SectionCard>
    </div>
  );
};
