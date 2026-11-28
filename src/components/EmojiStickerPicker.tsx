import { Search, Smile, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  EMOJI_CATEGORIES,
  STICKERS,
  STICKER_PACKS,
  type StickerDef,
  type StickerPackId,
} from '../shared/stickers';
import { StickerGraphic } from './StickerGraphic';

interface EmojiStickerPickerProps {
  mode: 'composer' | 'reaction';
  recentEmojis: string[];
  onPickEmoji: (emoji: string) => void;
  onPickSticker?: (sticker: StickerDef) => void;
  onClose: () => void;
}

export function EmojiStickerPicker({
  mode,
  recentEmojis,
  onPickEmoji,
  onPickSticker,
  onClose,
}: EmojiStickerPickerProps) {
  const [tab, setTab] = useState<'emojis' | 'stickers'>('emojis');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>(EMOJI_CATEGORIES[0].id);
  const [activePack, setActivePack] = useState<StickerPackId>('orbit_moods');

  const query = search.trim().toLowerCase();

  const filteredEmojis = useMemo(() => {
    if (!query) return null;
    return EMOJI_CATEGORIES.flatMap((c) => c.emojis).filter(
      (e) =>
        e.name.toLowerCase().includes(query) ||
        e.keywords.toLowerCase().includes(query) ||
        e.char.includes(query),
    );
  }, [query]);

  const filteredStickers = useMemo(() => {
    if (query) {
      return STICKERS.filter(
        (s) =>
          s.label.toLowerCase().includes(query) ||
          s.caption.toLowerCase().includes(query),
      );
    }
    return STICKERS.filter((s) => s.pack === activePack);
  }, [activePack, query]);

  const currentEmojiCategory =
    EMOJI_CATEGORIES.find((c) => c.id === activeCategory) ?? EMOJI_CATEGORIES[0];

  return (
    <div className="border-t border-white/10 bg-[#0d0d1c] text-white shadow-2xl">
      {/* Top Bar: Tabs + Search + Close */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-1 rounded-lg bg-[#141428] p-0.5">
          <button
            type="button"
            onClick={() => setTab('emojis')}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
              tab === 'emojis' ? 'bg-[#8b5cf6] text-white' : 'text-[#a1a1ba] hover:text-white'
            }`}
          >
            <Smile className="h-3.5 w-3.5" />
            Emojis
          </button>
          {mode === 'composer' && (
            <button
              type="button"
              onClick={() => setTab('stickers')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
                tab === 'stickers' ? 'bg-[#8b5cf6] text-white' : 'text-[#a1a1ba] hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Stickers
            </button>
          )}
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-xs">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#70708e]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'emojis' ? 'Search any emoji...' : 'Search stickers...'
              }
              className="min-h-[36px] w-full rounded-lg border border-white/12 bg-[#141428] pr-2.5 pl-8 text-sm text-white placeholder-[#70708e] focus:border-[#8b5cf6] focus:outline-none sm:text-xs"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#a1a1ba] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {tab === 'emojis' ? (
        <div className="px-3 py-2.5 sm:px-4">
          {!query && (
            <>
              {recentEmojis.length > 0 && (
                <div className="mb-2">
                  <p className="mb-1 text-[11px] font-medium text-[#8a8aa8]">Recently used</p>
                  <div className="flex flex-wrap gap-1">
                    {recentEmojis.slice(0, 10).map((em) => (
                      <button
                        key={`rec-${em}`}
                        type="button"
                        onClick={() => onPickEmoji(em)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-xl hover:bg-white/10 active:scale-95"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Category selector */}
              <div className="mb-2 flex gap-1 overflow-x-auto pb-1">
                {EMOJI_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition ${
                      activeCategory === cat.id
                        ? 'bg-white/15 text-white'
                        : 'text-[#a1a1ba] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="grid max-h-48 grid-cols-7 gap-1 overflow-y-auto pr-1 sm:grid-cols-10 md:grid-cols-12">
            {(filteredEmojis ?? currentEmojiCategory.emojis).map((item) => (
              <button
                key={`${item.char}-${item.name}`}
                type="button"
                title={item.name}
                onClick={() => onPickEmoji(item.char)}
                className="inline-flex h-10 w-full items-center justify-center rounded-lg text-xl hover:bg-white/10 active:scale-90 sm:h-9"
              >
                {item.char}
              </button>
            ))}
            {filteredEmojis && filteredEmojis.length === 0 && (
              <p className="col-span-full py-4 text-center text-xs text-[#8a8aa8]">
                No matching emojis found.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="px-3 py-2.5 sm:px-4">
          {!query && (
            <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
              {STICKER_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setActivePack(pack.id)}
                  className={`min-h-[34px] shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                    activePack === pack.id
                      ? 'bg-[#22d3ee] text-[#05050a]'
                      : 'bg-[#141428] text-[#a1a1ba] hover:text-white'
                  }`}
                >
                  {pack.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-6">
            {filteredStickers.map((sticker) => (
              <button
                key={sticker.id}
                type="button"
                title={sticker.label}
                onClick={() => onPickSticker?.(sticker)}
                className="text-left focus:outline-none"
              >
                <StickerGraphic sticker={sticker} size="picker" />
              </button>
            ))}
            {filteredStickers.length === 0 && (
              <p className="col-span-full py-6 text-center text-xs text-[#8a8aa8]">
                No stickers match "{search}".
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
