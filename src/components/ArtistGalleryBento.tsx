import React, { useEffect, useRef, useState } from 'react';
import { X, Maximize2, ChevronLeft, ChevronRight } from 'lucide-react';
import { PhotoItem } from '../data/catalog';
import { GALLERY_PAGE_SIZE } from '../data/portalLimits';
import { usePortfolio } from '../context/PortfolioContext';
import { ScrollMorphBlock } from './ScrollMorphStage';

// Keep each bento gallery page sized to GALLERY_PAGE_SIZE (14 frames/page, capped at 3 pages)
const PAGE_SIZE = GALLERY_PAGE_SIZE;

const TiltPhotoCard: React.FC<{ item: PhotoItem; onSelect: (p: PhotoItem) => void }> = ({
  item,
  onSelect,
}) => {
  const cardRef = useRef<HTMLButtonElement | null>(null);

  // Direct DOM transform for 3D tilt (zero React state re-renders per frame)
  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = cardRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`;
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
  };

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={() => onSelect(item)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      className={`group relative overflow-hidden rounded-[26px] border border-white/12 bg-[#14181E] text-left cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FACC15] ${item.span} ${item.aspect}`}
    >
      <img
        src={item.src}
        alt={item.caption}
        width={700}
        height={700}
        loading="lazy"
        className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${
          item.objectPos ?? 'object-center'
        }`}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/90 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity" />

      <span className="pointer-events-none absolute right-4 bottom-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0C0E]/80 border border-white/20 text-[#FACC15] opacity-0 group-hover:opacity-100 transition-opacity">
        <Maximize2 className="h-3.5 w-3.5" />
      </span>
    </button>
  );
};

export const ArtistGalleryBento: React.FC = () => {
  const { data } = usePortfolio();
  const gallery = data.gallery;
  const [activePhoto, setActivePhoto] = useState<PhotoItem | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const sectionRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const totalPages = Math.max(1, Math.ceil(gallery.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagePhotos = gallery.slice(startIdx, startIdx + PAGE_SIZE);
  const rangeStart = gallery.length === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(startIdx + PAGE_SIZE, gallery.length);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safePage) return;
    setCurrentPage(clamped);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onClose = () => setActivePhoto(null);
    dialog.addEventListener('close', onClose);

    let onClick: ((e: MouseEvent) => void) | null = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      onClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      };
      dialog.addEventListener('click', onClick);
    }

    return () => {
      dialog.removeEventListener('close', onClose);
      if (onClick) dialog.removeEventListener('click', onClick);
    };
  }, []);

  const openPhoto = (photo: PhotoItem) => {
    setActivePhoto(photo);
    requestAnimationFrame(() => {
      dialogRef.current?.showModal();
    });
  };

  return (
    <section ref={sectionRef} id="gallery" className="relative py-20 sm:py-28 px-4 sm:px-8 bg-[#0B0C0E]">
      <ScrollMorphBlock variant="bento" className="py-2">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <h2 className="font-poster text-5xl sm:text-7xl tracking-wide text-[#F4F3EF]">
              {data.site.gallerySection.sectionTitle}
            </h2>
            <p className="max-w-md text-sm sm:text-base text-white/70">
              {data.site.gallerySection.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-4 sm:gap-5">
            {pagePhotos.map((photo) => (
              <TiltPhotoCard key={photo.id} item={photo} onSelect={openPhoto} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Gallery pagination"
              className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/10 pt-6"
            >
              <span className="font-mono-tech text-xs tracking-wider text-white/55">
                SHOWING {rangeStart}–{rangeEnd} OF {gallery.length} FRAMES
              </span>

              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#171B22] border border-white/10 p-1.5">
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage === 1}
                  aria-label="Previous gallery page"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {Array.from({ length: totalPages }, (_, idx) => {
                  const pageNum = idx + 1;
                  const active = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => handlePageChange(pageNum)}
                      aria-label={`Gallery page ${pageNum}`}
                      aria-current={active ? 'page' : undefined}
                      className={`h-9 min-w-[36px] rounded-full px-3 font-mono-tech text-xs font-bold tracking-wider transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FACC15] text-[#0B0C0E]'
                          : 'text-white/70 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage === totalPages}
                  aria-label="Next gallery page"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </nav>
          )}
        </div>
      </ScrollMorphBlock>

      {/* Native Lightbox Dialog */}
      <dialog
        ref={dialogRef}
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        aria-labelledby="lightbox-photo-caption"
        className="m-auto w-[min(92vw,860px)] rounded-3xl border border-white/15 bg-[#101318] p-4 sm:p-6 text-[#F4F3EF] shadow-2xl"
      >
        <div className="flex items-center justify-end pb-3">
          <h1 id="lightbox-photo-caption" className="sr-only">
            {activePhoto?.caption || 'Press photo'}
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            autoFocus
            aria-label="Close photo preview"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/8 text-white hover:bg-[#FACC15] hover:text-[#0B0C0E] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {activePhoto && (
          <img
            src={activePhoto.src}
            alt={activePhoto.caption}
            width={1000}
            height={1000}
            className="max-h-[78vh] w-full rounded-2xl object-contain bg-black"
          />
        )}
      </dialog>
    </section>
  );
};
