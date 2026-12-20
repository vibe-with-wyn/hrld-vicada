import React, { useRef, useState } from 'react';
import { Layers, RotateCcw, Trash2 } from 'lucide-react';
import { StickerItem, TrackItem } from '../../data/catalog';
import { TEXT_LIMITS } from '../../data/portalLimits';
import {
  FieldInput,
  FieldSelect,
  PortalMode,
  UploadAssetButton,
} from './PortalPrimitives';

interface StickerWallBoardEditorProps {
  stickers: StickerItem[];
  allTracks: TrackItem[];
  bgHeadlineLine1: string;
  bgHeadlineLine2: string;
  bgTagline: string;
  mode: PortalMode;
  onChange: (nextStickers: StickerItem[]) => void;
  onError: (msg: string) => void;
}

export const StickerWallBoardEditor: React.FC<StickerWallBoardEditorProps> = ({
  stickers,
  allTracks,
  bgHeadlineLine1,
  bgHeadlineLine2,
  bgTagline,
  mode,
  onChange,
  onError,
}) => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(() => stickers[0]?.id ?? '');
  const dragStateRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const selectedSticker =
    stickers.find((s) => s.id === selectedId) ?? stickers[0] ?? null;

  const updateOne = (id: string, patch: Partial<StickerItem>) => {
    onChange(stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleStickerPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    sticker: StickerItem
  ) => {
    e.preventDefault();
    setSelectedId(sticker.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      id: sticker.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: sticker.x,
      originY: sticker.y,
    };
  };

  const handleStickerPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    const board = boardRef.current;
    if (!drag || !board) return;
    const rect = board.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const nextX = Math.max(0, Math.min(90, Math.round(drag.originX + dxPct)));
    const nextY = Math.max(0, Math.min(86, Math.round(drag.originY + dyPct)));
    updateOne(drag.id, { x: nextX, y: nextY });
  };

  const endDrag = () => {
    dragStateRef.current = null;
  };

  const maxZ = stickers.reduce((acc, s) => Math.max(acc, s.zIndex), 10);
  const minZ = stickers.reduce((acc, s) => Math.min(acc, s.zIndex), 1);

  return (
    <div className="space-y-4">
      {/* Interactive Mini Board Preview */}
      <div
        ref={boardRef}
        aria-label="Interactive sticker placement board"
        className="relative h-[280px] sm:h-[360px] w-full overflow-hidden rounded-2xl border-2 border-[#0B0C0E]/20 bg-[#EAE8E1] select-none shadow-inner"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_35%_42%,rgba(250,204,21,0.34),transparent_42%),radial-gradient(circle_at_68%_55%,rgba(22,163,74,0.26),transparent_46%)]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4"
        >
          <p className="font-poster text-3xl sm:text-5xl leading-[0.9] tracking-tight text-[#0B0C0E]/75">
            {bgHeadlineLine1}
            <br />
            {bgHeadlineLine2}
          </p>
          <p className="mt-2 font-mono-tech text-[10px] tracking-[0.2em] text-[#0B0C0E]/55">
            {bgTagline}
          </p>
        </div>

        {stickers.map((stk) => {
          const active = selectedSticker?.id === stk.id;
          return (
            <button
              key={stk.id}
              type="button"
              onClick={() => setSelectedId(stk.id)}
              onPointerDown={(e) => handleStickerPointerDown(e, stk)}
              onPointerMove={handleStickerPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              aria-label={`Select or drag sticker ${stk.label}`}
              style={{
                left: `${stk.x}%`,
                top: `${stk.y}%`,
                width: `${Math.max(10, Math.min(28, (stk.width / 1150) * 100))}%`,
                zIndex: stk.zIndex,
                transform: `rotate(${stk.rotate}deg)`,
              }}
              className={`absolute cursor-grab active:cursor-grabbing touch-none rounded-lg transition-shadow focus:outline-none ${
                active ? 'ring-2 ring-[#FACC15] ring-offset-2 ring-offset-[#EAE8E1]' : 'hover:opacity-95'
              }`}
            >
              <img
                src={stk.src}
                alt={stk.label}
                draggable={false}
                className="w-full h-auto pointer-events-none"
              />
            </button>
          );
        })}

        <span className="pointer-events-none absolute bottom-2.5 right-3 rounded-full bg-[#0B0C0E]/75 px-3 py-1 font-mono-tech text-[10px] tracking-wider text-[#F4F3EF]">
          Drag any sticker on the board to reposition
        </span>
      </div>

      {/* Quick Sticker Selector Strip */}
      {stickers.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {stickers.map((stk) => {
            const active = selectedSticker?.id === stk.id;
            return (
              <button
                key={stk.id}
                type="button"
                onClick={() => setSelectedId(stk.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 font-mono-tech text-[11px] transition-colors cursor-pointer ${
                  active
                    ? 'border-[#FACC15] bg-[#0D4F2B] text-[#FACC15] font-bold'
                    : 'border-white/15 bg-[#0B0C0E] text-white/75 hover:border-white/35'
                }`}
              >
                <img src={stk.src} alt="" className="h-4 w-4 object-contain" />
                <span className="max-w-[120px] truncate">{stk.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Focused Selected Sticker Inspector */}
      {selectedSticker && (
        <div className="rounded-2xl border border-[#22C55E]/35 bg-[#0B0C0E]/85 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={selectedSticker.src}
                alt={selectedSticker.label}
                className="h-11 w-11 rounded-xl border border-white/15 bg-[#EAE8E1]/90 p-1 object-contain shrink-0"
              />
              <div className="min-w-0">
                <span className="font-mono-tech text-[10px] font-bold tracking-[0.16em] text-[#22C55E] uppercase">
                  SELECTED STICKER
                </span>
                <p className="truncate font-display text-base font-bold text-[#F4F3EF]">
                  {selectedSticker.label}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => updateOne(selectedSticker.id, { zIndex: maxZ + 1 })}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#12161C] px-3 py-1.5 font-mono-tech text-[11px] text-white/80 hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Bring Forward</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateOne(selectedSticker.id, { zIndex: Math.max(1, minZ - 1) })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#12161C] px-3 py-1.5 font-mono-tech text-[11px] text-white/80 hover:border-white/40 cursor-pointer"
              >
                <span>Send Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const remaining = stickers.filter((s) => s.id !== selectedSticker.id);
                  onChange(remaining);
                  setSelectedId(remaining[0]?.id ?? '');
                }}
                aria-label="Delete selected sticker"
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-950/35 px-3 py-1.5 font-mono-tech text-[11px] text-red-300 hover:bg-red-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1">
              <FieldInput
                label="Sticker Name"
                value={selectedSticker.label}
                maxLength={TEXT_LIMITS.short}
                onChange={(v) => updateOne(selectedSticker.id, { label: v })}
              />
            </div>
            <div className="flex-1">
              <FieldInput
                label="Artwork URL (SVG or PNG)"
                type="url"
                value={selectedSticker.src}
                maxLength={TEXT_LIMITS.url}
                onChange={(v) => updateOne(selectedSticker.id, { src: v })}
              />
            </div>
            <UploadAssetButton
              label="Upload Sticker"
              accept="image/*,.svg"
              mode={mode}
              folder="stickers"
              onError={onError}
              onUploaded={(url) => updateOne(selectedSticker.id, { src: url })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-white/10 bg-[#12161C]/75 p-3.5">
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-tech text-[10px] font-bold tracking-wider text-white/70 uppercase">
                <label htmlFor="sticker-size-slider">Sticker Size</label>
                <span className="text-[#FACC15]">{selectedSticker.width}px</span>
              </div>
              <input
                id="sticker-size-slider"
                type="range"
                min={120}
                max={380}
                step={10}
                value={selectedSticker.width}
                onChange={(e) =>
                  updateOne(selectedSticker.id, { width: Number(e.target.value) })
                }
                className="w-full accent-[#FACC15] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono-tech text-[10px] font-bold tracking-wider text-white/70 uppercase">
                <label htmlFor="sticker-tilt-slider">Tilt Angle</label>
                <div className="flex items-center gap-2">
                  <span className="text-[#FACC15]">{selectedSticker.rotate}°</span>
                  <button
                    type="button"
                    onClick={() => updateOne(selectedSticker.id, { rotate: 0 })}
                    className="inline-flex items-center gap-1 rounded border border-white/15 px-1.5 py-0.5 text-[9px] text-white/70 hover:text-[#FACC15] cursor-pointer"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>0°</span>
                  </button>
                </div>
              </div>
              <input
                id="sticker-tilt-slider"
                type="range"
                min={-25}
                max={25}
                step={1}
                value={selectedSticker.rotate}
                onChange={(e) =>
                  updateOne(selectedSticker.id, { rotate: Number(e.target.value) })
                }
                className="w-full accent-[#FACC15] cursor-pointer"
              />
            </div>
          </div>

          <FieldSelect
            label="Play Song on Double-Click (Optional)"
            value={selectedSticker.trackId ?? ''}
            options={[
              { value: '', label: 'Decorative sticker only (no audio)' },
              ...allTracks.map((t) => ({ value: t.id, label: `${t.title} (${t.album})` })),
            ]}
            onChange={(v) =>
              updateOne(selectedSticker.id, { trackId: v || undefined })
            }
          />
        </div>
      )}
    </div>
  );
};
