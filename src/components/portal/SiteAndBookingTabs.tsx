import React from 'react';
import { Plus } from 'lucide-react';
import {
  CraftPillar,
  flattenTracks,
  MarqueeToken,
  MarqueeVariant,
  PortfolioData,
  StoryChapter,
  StreamingLinkItem,
} from '../../data/catalog';
import {
  FieldInput,
  FieldSelect,
  FieldTextarea,
  PortalMode,
  ReorderControls,
  SectionCard,
  UploadAssetButton,
} from './PortalPrimitives';
import { COLLECTION_CAPS, TEXT_LIMITS } from '../../data/portalLimits';

function moveItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[idx], copy[target]] = [copy[target], copy[idx]];
  return copy;
}

function splitPlatformLabel(label: string): [string, string] {
  const clean = label.trim().toUpperCase();
  if (!clean) return ['', ''];
  const mid = Math.ceil(clean.length / 2);
  return [clean.slice(0, mid), clean.slice(mid)];
}

export const HeroAndMarqueeTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const hero = draft.site.hero;
  const pre = draft.site.preloader;
  const nav = draft.site.nav;

  const setHero = (patch: Partial<PortfolioData['site']['hero']>) =>
    onChange({ ...draft, site: { ...draft.site, hero: { ...hero, ...patch } } });

  const setMarqueeItems = (items: MarqueeToken[]) =>
    onChange({ ...draft, marquee: { ...draft.marquee, items } });

  return (
    <div className="space-y-6">
      <SectionCard
        title="Hero Copy & Media"
        subtitle="Edit the landing headlines, featured drop spotlight, and hero backdrop video."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Headline Line 1"
            value={hero.headlineLine1}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setHero({ headlineLine1: v })}
          />
          <FieldInput
            label="Headline Line 2"
            value={hero.headlineLine2}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setHero({ headlineLine2: v })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <FieldInput
            label="Hero Intro Start"
            value={hero.subtitlePrefix}
            maxLength={TEXT_LIMITS.note}
            onChange={(v) => setHero({ subtitlePrefix: v })}
          />
          <FieldInput
            label="Yellow Highlight Text"
            value={hero.subtitleHighlight}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setHero({ subtitleHighlight: v })}
          />
          <FieldInput
            label="Hero Intro End"
            value={hero.subtitleSuffix}
            maxLength={TEXT_LIMITS.note}
            onChange={(v) => setHero({ subtitleSuffix: v })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <FieldInput
            label="Story Button Label"
            value={hero.storyCtaLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setHero({ storyCtaLabel: v })}
          />
          <FieldInput
            label="Featured Card Title"
            value={hero.featuredTitle}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setHero({ featuredTitle: v })}
          />
          <FieldInput
            label="Featured Card Subtitle"
            value={hero.featuredSubtitle}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setHero({ featuredSubtitle: v })}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="flex items-end gap-2.5">
            {hero.logoSrc && (
              <img
                src={hero.logoSrc}
                alt="Hero logo preview"
                className="h-10 w-10 rounded-lg object-contain border border-white/15 bg-black p-1 shrink-0"
              />
            )}
            <div className="flex-1">
              <FieldInput
                label="Hero Logo Image URL"
                type="url"
                value={hero.logoSrc}
                maxLength={TEXT_LIMITS.url}
                onChange={(v) => setHero({ logoSrc: v })}
              />
            </div>
            <UploadAssetButton
              label="Logo"
              accept="image/*"
              mode={mode}
              folder="branding"
              onError={onError}
              onUploaded={(url) => setHero({ logoSrc: url })}
            />
          </div>

          <div className="flex items-end gap-2.5">
            {hero.featuredImage && (
              <img
                src={hero.featuredImage}
                alt="Featured card preview"
                className="h-10 w-10 rounded-lg object-cover border border-white/15 shrink-0"
              />
            )}
            <div className="flex-1">
              <FieldInput
                label="Featured Card Image URL"
                type="url"
                value={hero.featuredImage}
                maxLength={TEXT_LIMITS.url}
                onChange={(v) => setHero({ featuredImage: v })}
              />
            </div>
            <UploadAssetButton
              label="Image"
              accept="image/*"
              mode={mode}
              folder="hero"
              onError={onError}
              onUploaded={(url) => setHero({ featuredImage: url })}
            />
          </div>

          <div className="flex items-end gap-2.5">
            <div className="flex-1">
              <FieldInput
                label="Hero Backdrop Video URL"
                type="url"
                value={hero.backdropVideo}
                maxLength={TEXT_LIMITS.url}
                onChange={(v) => setHero({ backdropVideo: v })}
              />
            </div>
            <UploadAssetButton
              label="Video"
              accept="video/mp4,video/*"
              mode={mode}
              folder="hero-video"
              posterFolder="hero"
              optimizeImage={false}
              onError={onError}
              onUploaded={(url, _dur, posterUrl) =>
                setHero({
                  backdropVideo: url,
                  backdropPoster: posterUrl || hero.backdropPoster,
                })
              }
            />
          </div>

          <div className="flex items-end gap-2.5">
            {hero.backdropPoster && (
              <img
                src={hero.backdropPoster}
                alt="Hero backdrop poster"
                className="h-10 w-14 rounded-lg object-cover border border-white/15 shrink-0"
              />
            )}
            <div className="flex-1">
              <FieldInput
                label="Hero Backdrop Poster URL"
                type="url"
                value={hero.backdropPoster}
                maxLength={TEXT_LIMITS.url}
                onChange={(v) => setHero({ backdropPoster: v })}
              />
            </div>
            <UploadAssetButton
              label="Poster"
              accept="image/*"
              mode={mode}
              folder="hero"
              onError={onError}
              onUploaded={(url) => setHero({ backdropPoster: url })}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title={`Release Marquee Strip (${draft.marquee.items.length}/${COLLECTION_CAPS.marqueeItems})`}
        subtitle="Scrolling marquee phrases and visual divider icon."
        action={
          <button
            type="button"
            disabled={draft.marquee.items.length >= COLLECTION_CAPS.marqueeItems}
            onClick={() => setMarqueeItems([...draft.marquee.items, { text: 'NEW DROP', variant: 'gold' }])}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:bg-[#fde047] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Phrase</span>
          </button>
        }
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          {draft.marquee.dividerIconSrc && (
            <img
              src={draft.marquee.dividerIconSrc}
              alt="Marquee ribbon icon"
              className="h-10 w-10 rounded-lg object-contain border border-white/15 bg-black p-1 shrink-0"
            />
          )}
          <div className="flex-1">
            <FieldInput
              label="Ribbon Divider Icon URL"
              type="url"
              value={draft.marquee.dividerIconSrc}
              maxLength={TEXT_LIMITS.url}
              onChange={(v) =>
                onChange({ ...draft, marquee: { ...draft.marquee, dividerIconSrc: v } })
              }
            />
          </div>
          <UploadAssetButton
            label="Upload Icon"
            accept="image/*"
            mode={mode}
            folder="branding"
            onError={onError}
            onUploaded={(url) =>
              onChange({ ...draft, marquee: { ...draft.marquee, dividerIconSrc: url } })
            }
          />
        </div>

        <div className="space-y-2.5">
          {draft.marquee.items.map((item, idx) => (
            <div key={`${item.text}-${idx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-6">
                <FieldInput
                  label={`Marquee Text ${idx + 1}`}
                  value={item.text}
                  maxLength={TEXT_LIMITS.short}
                  onChange={(v) =>
                    setMarqueeItems(
                      draft.marquee.items.map((m, i) => (i === idx ? { ...m, text: v } : m))
                    )
                  }
                />
              </div>
              <div className="sm:col-span-4">
                <FieldSelect
                  label="Style"
                  value={item.variant}
                  options={[
                    { value: 'solid', label: 'Solid White' },
                    { value: 'outline', label: 'Outline' },
                    { value: 'gold', label: 'Gold Accent' },
                    { value: 'mono', label: 'Mono Tag' },
                  ]}
                  onChange={(v) =>
                    setMarqueeItems(
                      draft.marquee.items.map((m, i) =>
                        i === idx ? { ...m, variant: v as MarqueeVariant } : m
                      )
                    )
                  }
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <ReorderControls
                  index={idx}
                  total={draft.marquee.items.length}
                  onMove={(dir) => setMarqueeItems(moveItem(draft.marquee.items, idx, dir))}
                  onDelete={() => setMarqueeItems(draft.marquee.items.filter((_, i) => i !== idx))}
                />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard
        title="Top Navigation & Opening Screen"
        subtitle="Customize menu bar labels and loading messages shown on the 3D entrance."
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <FieldInput
            label="Menu: Releases"
            value={nav.releasesLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, nav: { ...nav, releasesLabel: v } } })
            }
          />
          <FieldInput
            label="Menu: Live & MVs"
            value={nav.liveMvsLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, nav: { ...nav, liveMvsLabel: v } } })
            }
          />
          <FieldInput
            label="Menu: Sticker Wall"
            value={nav.stickerWallLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, nav: { ...nav, stickerWallLabel: v } } })
            }
          />
          <FieldInput
            label="Menu: Gallery"
            value={nav.galleryLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, nav: { ...nav, galleryLabel: v } } })
            }
          />
          <FieldInput
            label="Top Bar Booking Button"
            value={nav.bookingCtaLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, nav: { ...nav, bookingCtaLabel: v } } })
            }
          />
          <FieldInput
            label="Entrance 'Sound On' Button"
            value={pre.soundOnLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, preloader: { ...pre, soundOnLabel: v } } })
            }
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Opening Loading Text 1"
            value={pre.coreText}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, preloader: { ...pre, coreText: v } } })
            }
          />
          <FieldInput
            label="Opening Loading Text 2"
            value={pre.musicText}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) =>
              onChange({ ...draft, site: { ...draft.site, preloader: { ...pre, musicText: v } } })
            }
          />
        </div>
      </SectionCard>
    </div>
  );
};

export const StoryAndLinksTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const story = draft.story;
  const allTracks = flattenTracks(draft);

  const setStory = (patch: Partial<PortfolioData['story']>) =>
    onChange({ ...draft, story: { ...story, ...patch } });

  const setChapters = (chapters: StoryChapter[]) => setStory({ chapters });
  const setPillars = (pillars: CraftPillar[]) => setStory({ pillars });
  const setStreamingLinks = (streamingLinks: StreamingLinkItem[]) =>
    onChange({ ...draft, streamingLinks });

  return (
    <div className="space-y-6">
      <SectionCard
        title="Artist Story Page"
        subtitle="Customize the bio hero, featured soundtrack, journey chapters, and craft pillars."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Story Headline"
            value={story.headline}
            onChange={(v) => setStory({ headline: v })}
          />
          <FieldSelect
            label="Featured Story Track"
            value={story.featuredTrackId}
            options={allTracks.map((t) => ({ value: t.id, label: `${t.title} (${t.album})` }))}
            onChange={(v) => setStory({ featuredTrackId: v })}
          />
        </div>

        <FieldTextarea
          label="Story Intro Paragraph"
          rows={2}
          value={`${story.introPrefix}${story.introHighlight}${story.introSuffix}`}
          maxLength={TEXT_LIMITS.paragraph}
          onChange={(v) => setStory({ introPrefix: v, introHighlight: '', introSuffix: '' })}
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          {story.heroImage && (
            <img
              src={story.heroImage}
              alt="Story portrait preview"
              className="h-11 w-11 rounded-lg object-cover border border-white/15 shrink-0"
            />
          )}
          <div className="flex-1">
            <FieldInput
              label="Story Portrait URL"
              type="url"
              value={story.heroImage}
              maxLength={TEXT_LIMITS.url}
              onChange={(v) => setStory({ heroImage: v })}
            />
          </div>
          <UploadAssetButton
            label="Upload Portrait"
            accept="image/*"
            mode={mode}
            folder="story"
            onError={onError}
            onUploaded={(url) => setStory({ heroImage: url })}
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <h3 className="font-mono-tech text-xs font-bold tracking-[0.16em] text-white/75 uppercase">
            Journey Chapters ({story.chapters.length})
          </h3>
          <button
            type="button"
            onClick={() =>
              setChapters([
                ...story.chapters,
                {
                  title: 'New Chapter',
                  body: 'Story details...',
                  image: '/Artist/14.jpg',
                  imageAlt: 'Hrld Vicada session frame',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3.5 py-1.5 font-mono-tech text-[11px] font-bold text-[#0B0C0E] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Chapter</span>
          </button>
        </div>

        <div className="space-y-4">
          {story.chapters.map((ch, idx) => (
            <div key={`${ch.title}-${idx}`} className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-bold text-[#FACC15]">
                  Chapter {idx + 1} · {ch.title}
                </span>
                <ReorderControls
                  index={idx}
                  total={story.chapters.length}
                  onMove={(dir) => setChapters(moveItem(story.chapters, idx, dir))}
                  onDelete={() => setChapters(story.chapters.filter((_, i) => i !== idx))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FieldInput
                  label="Chapter Title"
                  value={ch.title}
                  onChange={(v) =>
                    setChapters(story.chapters.map((c, i) => (i === idx ? { ...c, title: v } : c)))
                  }
                />
                <FieldSelect
                  label="Chapter Track"
                  value={ch.trackId ?? ''}
                  options={[
                    { value: '', label: 'None' },
                    ...allTracks.map((t) => ({ value: t.id, label: t.title })),
                  ]}
                  onChange={(v) =>
                    setChapters(
                      story.chapters.map((c, i) =>
                        i === idx ? { ...c, trackId: v || undefined } : c
                      )
                    )
                  }
                />
              </div>

              <FieldTextarea
                label="Chapter Story"
                rows={2}
                value={ch.body}
                maxLength={TEXT_LIMITS.paragraph}
                onChange={(v) =>
                  setChapters(story.chapters.map((c, i) => (i === idx ? { ...c, body: v } : c)))
                }
              />

              <div className="flex items-end gap-2.5">
                {ch.image && (
                  <img
                    src={ch.image}
                    alt={ch.title}
                    className="h-10 w-14 rounded-lg object-cover border border-white/15 shrink-0"
                  />
                )}
                <div className="flex-1">
                  <FieldInput
                    label="Chapter Image URL"
                    type="url"
                    value={ch.image}
                    maxLength={TEXT_LIMITS.url}
                    onChange={(v) =>
                      setChapters(story.chapters.map((c, i) => (i === idx ? { ...c, image: v } : c)))
                    }
                  />
                </div>
                <UploadAssetButton
                  label="Image"
                  accept="image/*"
                  mode={mode}
                  folder="story"
                  onError={onError}
                  onUploaded={(url) =>
                    setChapters(story.chapters.map((c, i) => (i === idx ? { ...c, image: url } : c)))
                  }
                />
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="font-mono-tech text-xs font-bold tracking-[0.16em] text-white/75 uppercase">
              Craft Pillars ({story.pillars.length}/{COLLECTION_CAPS.craftPillars})
            </h3>
            <button
              type="button"
              disabled={story.pillars.length >= COLLECTION_CAPS.craftPillars}
              onClick={() =>
                setPillars([
                  ...story.pillars,
                  { title: 'New Pillar', description: 'Craft focus...' },
                ])
              }
              className="inline-flex items-center gap-1 rounded-full border border-white/15 px-3 py-1 font-mono-tech text-[10px] font-bold text-[#FACC15] hover:border-[#FACC15] disabled:opacity-45 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              <span>Add Pillar</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {story.pillars.map((pillar, idx) => (
              <div key={`${pillar.title}-${idx}`} className="rounded-2xl border border-white/10 bg-[#0B0C0E]/75 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] text-white/45">PILLAR {idx + 1}</span>
                  <ReorderControls
                    index={idx}
                    total={story.pillars.length}
                    onMove={(dir) => setPillars(moveItem(story.pillars, idx, dir))}
                    onDelete={() => setPillars(story.pillars.filter((_, i) => i !== idx))}
                  />
                </div>
                <FieldInput
                  label="Pillar Title"
                  value={pillar.title}
                  maxLength={TEXT_LIMITS.short}
                  onChange={(v) =>
                    setPillars(story.pillars.map((p, i) => (i === idx ? { ...p, title: v } : p)))
                  }
                />
                <FieldTextarea
                  label="Description"
                  rows={2}
                  value={pillar.description}
                  maxLength={TEXT_LIMITS.note}
                  onChange={(v) =>
                    setPillars(
                      story.pillars.map((p, i) => (i === idx ? { ...p, description: v } : p))
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title={`Streaming Platform Links (${draft.streamingLinks.length}/${COLLECTION_CAPS.streamingLinks})`}
        subtitle="Displayed in the Hero strip, Releases section, and Footer."
        action={
          <button
            type="button"
            disabled={draft.streamingLinks.length >= COLLECTION_CAPS.streamingLinks}
            onClick={() =>
              setStreamingLinks([
                ...draft.streamingLinks,
                { label: 'BANDCAMP', split: ['BAND', 'CAMP'], href: 'https://' },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-4 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Platform</span>
          </button>
        }
      >
        <div className="space-y-3">
          {draft.streamingLinks.map((link, idx) => (
            <div key={`${link.label}-${idx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <FieldInput
                  label="Platform Name"
                  value={link.label}
                  maxLength={TEXT_LIMITS.short}
                  onChange={(v) =>
                    setStreamingLinks(
                      draft.streamingLinks.map((l, i) =>
                        i === idx ? { ...l, label: v, split: splitPlatformLabel(v) } : l
                      )
                    )
                  }
                />
              </div>
              <div className="sm:col-span-7">
                <FieldInput
                  label="Profile / Artist URL"
                  type="url"
                  value={link.href}
                  maxLength={TEXT_LIMITS.url}
                  onChange={(v) =>
                    setStreamingLinks(
                      draft.streamingLinks.map((l, i) => (i === idx ? { ...l, href: v } : l))
                    )
                  }
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <ReorderControls
                  index={idx}
                  total={draft.streamingLinks.length}
                  onMove={(dir) => setStreamingLinks(moveItem(draft.streamingLinks, idx, dir))}
                  onDelete={() =>
                    setStreamingLinks(draft.streamingLinks.filter((_, i) => i !== idx))
                  }
                />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
};

export const BookingAndFooterTab: React.FC<{
  draft: PortfolioData;
  mode: PortalMode;
  onChange: (next: PortfolioData) => void;
  onError: (msg: string) => void;
}> = ({ draft, mode, onChange, onError }) => {
  const booking = draft.booking;
  const footer = draft.site.footer;

  const setBooking = (patch: Partial<PortfolioData['booking']>) =>
    onChange({ ...draft, booking: { ...booking, ...patch } });

  const setFooter = (patch: Partial<PortfolioData['site']['footer']>) =>
    onChange({ ...draft, site: { ...draft.site, footer: { ...footer, ...patch } } });

  return (
    <div className="space-y-6">
      <SectionCard
        title="Booking & Direct Management"
        subtitle="Update management email, Messenger links, and booking modal copy."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Management Email"
            type="email"
            value={booking.managementEmail}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setBooking({ managementEmail: v })}
          />
          <FieldInput
            label="Booking Form Title"
            value={booking.modalTitle}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setBooking({ modalTitle: v })}
          />
        </div>

        <FieldInput
          label="Booking Form Subtitle"
          value={booking.modalSubtitle}
          maxLength={TEXT_LIMITS.note}
          onChange={(v) => setBooking({ modalSubtitle: v })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Messenger Mobile Link (m.me)"
            type="url"
            value={booking.messengerMobileUrl}
            maxLength={TEXT_LIMITS.url}
            onChange={(v) => setBooking({ messengerMobileUrl: v })}
          />
          <FieldInput
            label="Messenger Desktop Link (Facebook Messages)"
            type="url"
            value={booking.messengerDesktopUrl}
            maxLength={TEXT_LIMITS.url}
            onChange={(v) => setBooking({ messengerDesktopUrl: v })}
          />
        </div>
      </SectionCard>

      <SectionCard
        title="Footer Section"
        subtitle="Manage the footer headline, booking button, footer logo, and copyright name."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FieldInput
            label="Footer Headline"
            value={footer.headline}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setFooter({ headline: v })}
          />
          <FieldInput
            label="Footer Booking Button Text"
            value={footer.bookingCtaLabel}
            maxLength={TEXT_LIMITS.short}
            onChange={(v) => setFooter({ bookingCtaLabel: v })}
          />
        </div>

        <FieldTextarea
          label="Footer Subtitle"
          rows={2}
          value={footer.subtitle}
          maxLength={TEXT_LIMITS.paragraph}
          onChange={(v) => setFooter({ subtitle: v })}
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
          {footer.logoSrc && (
            <img
              src={footer.logoSrc}
              alt="Footer logo preview"
              className="h-10 w-10 rounded-lg object-contain border border-white/15 bg-black p-1 shrink-0"
            />
          )}
          <div className="flex-1">
            <FieldInput
              label="Footer Logo URL"
              type="url"
              value={footer.logoSrc}
              maxLength={TEXT_LIMITS.url}
              onChange={(v) => setFooter({ logoSrc: v })}
            />
          </div>
          <UploadAssetButton
            label="Upload Logo"
            accept="image/*"
            mode={mode}
            folder="branding"
            onError={onError}
            onUploaded={(url) => setFooter({ logoSrc: url })}
          />
        </div>

        <FieldInput
          label="Copyright Name"
          value={footer.copyrightName}
          maxLength={TEXT_LIMITS.short}
          onChange={(v) => setFooter({ copyrightName: v })}
        />
      </SectionCard>
    </div>
  );
};
