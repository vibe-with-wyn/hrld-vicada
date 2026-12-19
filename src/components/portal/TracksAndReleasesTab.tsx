import React, { useState } from 'react';
import { Plus } from 'lucide-react';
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

type TrackGroupKey = keyof PortfolioData['tracks'];

const TRACK_GROUPS: Array<{ key: TrackGroupKey; label: string; defaultAlbum: string; defaultType: ReleaseType }> = [
  { key: 'album7665', label: '7665 ALBUM', defaultAlbum: '7665 ALBUM', defaultType: 'ALBUM' },
  { key: 'switchAlbum', label: 'SWITCH ALBUM', defaultAlbum: 'SWITCH ALBUM', defaultType: 'ALBUM' },
  { key: 'ep', label: 'HRLD EP', defaultAlbum: 'HRLD EP', defaultType: 'EP' },
  { key: 'singles', label: 'SINGLES', defaultAlbum: 'PASUNDAYAG', defaultType: 'SINGLE' },
];

function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[idx], copy[target]] = [copy[target], copy[idx]];
  return copy;
}

export const TracksAndReleasesTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const [activeGroup, setActiveGroup] = useState<TrackGroupKey>('album7665');
  const activeMeta = TRACK_GROUPS.find((g) => g.key === activeGroup) ?? TRACK_GROUPS[0];
  const groupTracks = draft.tracks[activeGroup];

  const updateTracks = (nextList: TrackItem[]) => {
    const renumbered = nextList.map((item, idx) => ({
      ...item,
      number: String(idx + 1).padStart(2, '0'),
    }));
    onChange({
      ...draft,
      tracks: { ...draft.tracks, [activeGroup]: renumbered },
    });
  };

  const addTrack = () => {
    const num = String(groupTracks.length + 1).padStart(2, '0');
    const nextTrack: TrackItem = {
      id: `track-${Date.now()}`,
      number: num,
      title: 'NEW TRACK',
      album: activeMeta.defaultAlbum,
      releaseType: activeMeta.defaultType,
      src: '',
      duration: '2:45',
      vibe: 'CDO 9000',
      bpm: '140',
      ...(activeMeta.defaultType === 'SINGLE' ? { coverSrc: '/Artist/14.jpg' } : {}),
    };
    updateTracks([...groupTracks, nextTrack]);
  };

  const updateReleases = (nextReleases: ReleaseMetaItem[]) => {
    onChange({ ...draft, releases: nextReleases });
  };

  const updatePlaceholders = (nextPlaceholders: PlaceholderReleaseItem[]) => {
    onChange({ ...draft, placeholderReleases: nextPlaceholders });
  };

  return (
    <div className="space-y-6">
      <SectionCard
        title="Tracks & Audio"
        subtitle="Upload MP3/WAV tracks to Blob Storage (duration auto-detects from audio metadata), rename, or reorder tracklists."
        action={
          <button
            type="button"
            onClick={addTrack}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:bg-[#fde047] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Track to {activeMeta.label}</span>
          </button>
        }
      >
        <div className="flex flex-wrap gap-2">
          {TRACK_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setActiveGroup(g.key)}
              className={`rounded-full px-4 py-2 font-mono-tech text-xs tracking-wider transition-colors cursor-pointer ${
                activeGroup === g.key
                  ? 'bg-[#0D4F2B] text-[#FACC15] border border-[#22C55E]/50 font-bold'
                  : 'bg-[#0B0C0E] text-white/70 border border-white/10 hover:text-white'
              }`}
            >
              {g.label} ({draft.tracks[g.key].length})
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {groupTracks.map((track, idx) => (
            <div
              key={track.id}
              className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono-tech text-xs font-bold text-[#FACC15]">
                  #{track.number} · {track.title || 'Untitled Track'}
                </span>
                <ReorderControls
                  index={idx}
                  total={groupTracks.length}
                  onMove={(dir) => updateTracks(moveItem(groupTracks, idx, dir))}
                  onDelete={() => updateTracks(groupTracks.filter((_, i) => i !== idx))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <FieldInput
                  label="Track Title"
                  value={track.title}
                  onChange={(v) =>
                    updateTracks(groupTracks.map((t, i) => (i === idx ? { ...t, title: v } : t)))
                  }
                />
                <FieldInput
                  label="Album / Collection Key"
                  value={track.album}
                  onChange={(v) =>
                    updateTracks(groupTracks.map((t, i) => (i === idx ? { ...t, album: v } : t)))
                  }
                />
                <FieldSelect
                  label="Release Type"
                  value={track.releaseType}
                  options={[
                    { value: 'ALBUM', label: 'ALBUM' },
                    { value: 'EP', label: 'EP' },
                    { value: 'SINGLE', label: 'SINGLE' },
                  ]}
                  onChange={(v) =>
                    updateTracks(
                      groupTracks.map((t, i) =>
                        i === idx ? { ...t, releaseType: v as ReleaseType } : t
                      )
                    )
                  }
                />
                <FieldInput
                  label="Duration (m:ss)"
                  value={track.duration}
                  onChange={(v) =>
                    updateTracks(groupTracks.map((t, i) => (i === idx ? { ...t, duration: v } : t)))
                  }
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
                <div className="lg:col-span-5">
                  <FieldInput
                    label="Audio File URL"
                    value={track.src}
                    placeholder="https://... or /Albums/..."
                    onChange={(v) =>
                      updateTracks(groupTracks.map((t, i) => (i === idx ? { ...t, src: v } : t)))
                    }
                  />
                </div>
                <div className="lg:col-span-2 flex items-end">
                  <UploadAssetButton
                    label="Upload Audio"
                    accept="audio/*"
                    mode={mode}
                    folder="audio"
                    optimizeImage={false}
                    onError={onError}
                    onUploaded={(url, detectedDuration) =>
                      updateTracks(
                        groupTracks.map((t, i) =>
                          i === idx
                            ? {
                                ...t,
                                src: url,
                                duration: detectedDuration || t.duration,
                              }
                            : t
                        )
                      )
                    }
                  />
                </div>
                <div className="lg:col-span-3">
                  <FieldInput
                    label="Vibe / Tag"
                    value={track.vibe}
                    onChange={(v) =>
                      updateTracks(groupTracks.map((t, i) => (i === idx ? { ...t, vibe: v } : t)))
                    }
                  />
                </div>
                <div className="lg:col-span-2">
                  <FieldInput
                    label="BPM"
                    value={track.bpm}
                    onChange={(v) =>
                      updateTracks(groupTracks.map((t, i) => (i === idx ? { ...t, bpm: v } : t)))
                    }
                  />
                </div>
              </div>

              {track.releaseType === 'SINGLE' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end pt-1">
                  <div className="sm:col-span-9">
                    <FieldInput
                      label="Single Cover Image URL"
                      value={track.coverSrc ?? ''}
                      placeholder="/Artist/14.jpg"
                      onChange={(v) =>
                        updateTracks(
                          groupTracks.map((t, i) => (i === idx ? { ...t, coverSrc: v } : t))
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <UploadAssetButton
                      label="Upload Cover"
                      accept="image/*"
                      mode={mode}
                      folder="covers"
                      onError={onError}
                      onUploaded={(url) =>
                        updateTracks(
                          groupTracks.map((t, i) => (i === idx ? { ...t, coverSrc: url } : t))
                        )
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Release Covers & Wheel Slots"
        subtitle="Control album/EP artwork cards and section copy for the Releases wheel."
        action={
          <button
            type="button"
            onClick={() =>
              updateReleases([
                ...draft.releases,
                {
                  id: `release-${Date.now()}`,
                  title: 'NEW RELEASE',
                  releaseType: 'ALBUM',
                  albumKey: 'NEW ALBUM',
                  coverSrc: '/Artist/14.jpg',
                  coverPos: 'object-center',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 font-mono-tech text-xs font-bold text-[#F4F3EF] hover:border-[#FACC15] hover:text-[#FACC15] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Release Card</span>
          </button>
        }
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

        <div className="space-y-4">
          {draft.releases.map((rel, idx) => (
            <div
              key={rel.id}
              className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono-tech text-xs font-bold text-[#FACC15]">
                  {rel.title} ({rel.albumKey})
                </span>
                <ReorderControls
                  index={idx}
                  total={draft.releases.length}
                  onMove={(dir) => updateReleases(moveItem(draft.releases, idx, dir))}
                  onDelete={() => updateReleases(draft.releases.filter((_, i) => i !== idx))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <FieldInput
                  label="Display Title"
                  value={rel.title}
                  onChange={(v) =>
                    updateReleases(draft.releases.map((r, i) => (i === idx ? { ...r, title: v } : r)))
                  }
                />
                <FieldInput
                  label="Matches Track Album Key"
                  value={rel.albumKey}
                  onChange={(v) =>
                    updateReleases(
                      draft.releases.map((r, i) => (i === idx ? { ...r, albumKey: v } : r))
                    )
                  }
                />
                <FieldSelect
                  label="Release Type"
                  value={rel.releaseType}
                  options={[
                    { value: 'ALBUM', label: 'ALBUM' },
                    { value: 'EP', label: 'EP' },
                    { value: 'SINGLE', label: 'SINGLE' },
                  ]}
                  onChange={(v) =>
                    updateReleases(
                      draft.releases.map((r, i) =>
                        i === idx ? { ...r, releaseType: v as ReleaseType } : r
                      )
                    )
                  }
                />
                <FieldInput
                  label="Cover Object Position"
                  value={rel.coverPos ?? 'object-center'}
                  onChange={(v) =>
                    updateReleases(
                      draft.releases.map((r, i) => (i === idx ? { ...r, coverPos: v } : r))
                    )
                  }
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                <div className="flex-1">
                  <FieldInput
                    label="Cover Art URL"
                    value={rel.coverSrc}
                    onChange={(v) =>
                      updateReleases(
                        draft.releases.map((r, i) => (i === idx ? { ...r, coverSrc: v } : r))
                      )
                    }
                  />
                </div>
                <UploadAssetButton
                  label="Upload Cover"
                  accept="image/*"
                  mode={mode}
                  folder="covers"
                  onError={onError}
                  onUploaded={(url) =>
                    updateReleases(
                      draft.releases.map((r, i) => (i === idx ? { ...r, coverSrc: url } : r))
                    )
                  }
                />
              </div>
            </div>
          ))}
        </div>

        <details className="rounded-2xl border border-white/10 bg-[#0B0C0E]/55 p-4">
          <summary className="cursor-pointer font-mono-tech text-xs font-bold tracking-wider text-white/75 hover:text-[#FACC15]">
            UPCOMING WHEEL PLACEHOLDERS ({draft.placeholderReleases.length})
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
