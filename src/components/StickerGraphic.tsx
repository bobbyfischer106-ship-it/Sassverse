import type { StickerDef } from '../shared/stickers';

function renderStickerMotif(sticker: StickerDef) {
  const { primaryColor: p, accentColor: a } = sticker;

  switch (sticker.motif) {
    case 'coffee':
      return (
        <g>
          <path d="M24 38h28v16a14 14 0 0 1-28 0V38Z" fill={p} opacity="0.9" />
          <path d="M52 42h5a5 5 0 0 1 0 10h-5" stroke={a} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M30 28c0-4 4-4 4-8M38 27c0-4 4-4 4-8M46 28c0-4 4-4 4-8" stroke={a} strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <circle cx="38" cy="48" r="3" fill="#0b0b14" />
        </g>
      );
    case 'mic_drop':
      return (
        <g>
          <rect x="34" y="20" width="12" height="18" rx="6" fill={a} />
          <path d="M31 33a9 9 0 0 0 18 0" stroke={p} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M40 42v14M33 56h14" stroke={p} strokeWidth="3" strokeLinecap="round" />
          <path d="M23 46l5 4M57 46l-5 4" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'galaxy_brain':
      return (
        <g>
          <circle cx="40" cy="39" r="15" fill={p} opacity="0.28" />
          <ellipse cx="40" cy="39" rx="22" ry="8" transform="rotate(-22 40 39)" stroke={a} strokeWidth="2.5" fill="none" />
          <ellipse cx="40" cy="39" rx="22" ry="8" transform="rotate(24 40 39)" stroke={p} strokeWidth="2.5" fill="none" />
          <circle cx="40" cy="39" r="7" fill={a} />
          <circle cx="24" cy="24" r="2" fill="#fff" />
          <circle cx="57" cy="28" r="2" fill="#fff" />
        </g>
      );
    case 'shipped':
      return (
        <g>
          <path d="M40 19c7 6 10 15 10 24H30c0-9 3-18 10-24Z" fill={p} />
          <circle cx="40" cy="34" r="4" fill="#0b0b14" />
          <path d="M30 41l-7 6h7M50 41l7 6h-7" fill={a} />
          <path d="M35 46l5 12 5-12" fill={a} />
        </g>
      );
    case 'zero_sleep':
      return (
        <g>
          <path d="M47 23a15 15 0 1 0 10 24 12 12 0 0 1-10-24Z" fill={p} />
          <circle cx="32" cy="39" r="2.5" fill="#fff" />
          <circle cx="41" cy="40" r="2.5" fill="#fff" />
          <path d="M51 24l6-4M54 31h6" stroke={a} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'touch_grass':
      return (
        <g>
          <rect x="20" y="48" width="40" height="8" rx="4" fill={p} />
          <path d="M26 48c0-10-4-16-4-16s7 5 8 16M35 48c1-13 5-21 5-21s3 9 2 21M46 48c2-11 8-17 8-17s-1 9-2 17" stroke={a} strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="56" cy="24" r="5" fill={a} />
        </g>
      );
    case 'approved':
      return (
        <g>
          <circle cx="40" cy="39" r="17" fill={p} opacity="0.22" stroke={p} strokeWidth="3" />
          <path d="M31 39l6 6 12-13" stroke={a} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      );
    case 'loading':
      return (
        <g>
          <circle cx="40" cy="39" r="16" stroke={p} strokeWidth="4" strokeDasharray="24 10" fill="none" opacity="0.85" />
          <circle cx="40" cy="39" r="9" stroke={a} strokeWidth="3" strokeDasharray="12 8" fill="none" />
          <circle cx="40" cy="39" r="3" fill="#fff" />
        </g>
      );
    case 'sure_jan':
      return (
        <g>
          <circle cx="40" cy="39" r="17" fill={p} opacity="0.24" stroke={p} strokeWidth="2.5" />
          <path d="M31 34h6M43 32l6-2" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="34" cy="38" r="2.2" fill="#fff" />
          <circle cx="46" cy="38" r="2.2" fill="#fff" />
          <path d="M34 47c3-2 9-2 12 0" stroke={a} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'slow_clap':
      return (
        <g>
          <path d="M29 45l8-15 6 4-6 14z" fill={p} />
          <path d="M40 48l10-14 5 5-9 12z" fill={a} />
          <path d="M24 27l4 3M56 26l-4 4M40 20v5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'plot_twist':
      return (
        <g>
          <path d="M23 48c6-16 14-24 20-24s10 10 14 24" stroke={p} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M51 39l6 9 6-8" stroke={a} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="40" cy="24" r="4" fill={a} />
        </g>
      );
    case 'per_my_last':
      return (
        <g>
          <rect x="23" y="25" width="34" height="24" rx="5" fill={p} opacity="0.9" />
          <path d="M23 29l17 11 17-11" stroke="#0b0b14" strokeWidth="3" fill="none" strokeLinejoin="round" />
          <circle cx="55" cy="25" r="5" fill={a} />
        </g>
      );
    case 'respectfully_no':
      return (
        <g>
          <circle cx="40" cy="39" r="16" fill={p} opacity="0.22" stroke={p} strokeWidth="3.5" />
          <path d="M29 28l22 22" stroke={a} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 'tech_debt':
      return (
        <g>
          <rect x="25" y="46" width="30" height="8" rx="3" fill={p} />
          <rect x="27" y="36" width="26" height="8" rx="3" fill={a} transform="rotate(-6 40 40)" />
          <rect x="29" y="25" width="22" height="8" rx="3" fill={p} transform="rotate(8 40 29)" />
        </g>
      );
    case 'not_my_circus':
      return (
        <g>
          <path d="M22 48l18-24 18 24H22Z" fill={p} opacity="0.88" />
          <path d="M40 24v24M31 48l9-24 9 24" stroke={a} strokeWidth="2.5" fill="none" />
          <circle cx="40" cy="20" r="3" fill={a} />
        </g>
      );
    case 'could_be_worse':
      return (
        <g>
          <path d="M40 21c6 7 12 12 12 20a12 12 0 1 1-24 0c0-6 4-11 7-15 1 4 3 5 5 5 0-4 0-7 0-10Z" fill={p} />
          <path d="M40 33c3 4 6 7 6 11a6 6 0 1 1-12 0c0-4 3-7 6-11Z" fill={a} />
        </g>
      );
    case 'dumpster_fire':
      return (
        <g>
          <rect x="24" y="39" width="32" height="17" rx="4" fill={p} />
          <path d="M32 39c0-7 5-11 8-17 3 5 8 9 8 17z" fill={a} />
          <path d="M24 44h32" stroke="#0b0b14" strokeWidth="2.5" />
        </g>
      );
    case 'full_send':
      return (
        <g>
          <path d="M22 40h28M42 30l12 10-12 10" stroke={a} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M24 31l8 9-8 9" stroke={p} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </g>
      );
    case 'vibe_check':
      return (
        <g>
          <path d="M20 39h7l5-13 6 24 6-18 4 7h12" stroke={a} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="56" cy="25" r="4" fill={p} />
        </g>
      );
    case 'ghost_mode':
      return (
        <g>
          <path d="M27 52V37a13 13 0 0 1 26 0v15l-5-4-4 4-4-4-4 4-4-4-5 4Z" fill={p} opacity="0.92" />
          <circle cx="35" cy="37" r="2.3" fill="#0b0b14" />
          <circle cx="45" cy="37" r="2.3" fill="#0b0b14" />
        </g>
      );
    case 'main_character':
      return (
        <g>
          <path d="M24 47l4-17 12 9 12-9 4 17H24Z" fill={p} />
          <circle cx="28" cy="26" r="3" fill={a} />
          <circle cx="40" cy="22" r="3.5" fill={a} />
          <circle cx="52" cy="26" r="3" fill={a} />
        </g>
      );
    case 'peak_cinema':
      return (
        <g>
          <rect x="23" y="32" width="34" height="22" rx="4" fill={p} />
          <path d="M23 32l34-7v7H23Z" fill={a} />
          <path d="M36 40l10 5-10 5V40Z" fill="#0b0b14" />
        </g>
      );
    case 'panic_mode':
      return (
        <g>
          <path d="M40 21l18 32H22L40 21Z" fill={p} opacity="0.9" />
          <path d="M40 33v10" stroke="#0b0b14" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="40" cy="48" r="2.2" fill="#0b0b14" />
        </g>
      );
    case 'crying_laughing':
      return (
        <g>
          <circle cx="40" cy="39" r="16" fill={p} opacity="0.25" stroke={p} strokeWidth="3" />
          <path d="M30 35l5-2-5-2M50 35l-5-2 5-2" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M32 43c3 6 13 6 16 0z" fill="#fff" />
          <circle cx="25" cy="41" r="3.2" fill={a} />
          <circle cx="55" cy="41" r="3.2" fill={a} />
        </g>
      );
  }
}

export function StickerGraphic({
  sticker,
  size = 'chat',
}: {
  sticker: StickerDef;
  size?: 'picker' | 'chat';
}) {
  const isPicker = size === 'picker';

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none transition-transform duration-150 ${
        isPicker
          ? 'h-24 w-full rounded-xl border border-white/10 p-2 hover:scale-[1.03]'
          : 'h-32 w-32 rounded-2xl border border-white/15 p-2.5 shadow-lg sm:h-36 sm:w-36'
      }`}
      style={{
        backgroundColor: sticker.bgColor,
        boxShadow: isPicker ? undefined : `0 10px 28px -12px ${sticker.primaryColor}80`,
      }}
    >
      <svg
        viewBox="0 0 80 72"
        className={isPicker ? 'h-14 w-16' : 'h-20 w-24 sm:h-24 sm:w-28'}
        aria-hidden="true"
      >
        {renderStickerMotif(sticker)}
      </svg>
      <span
        className={`font-display font-extrabold tracking-wide uppercase ${
          isPicker ? 'text-[10px]' : 'text-[11px]'
        }`}
        style={{ color: sticker.accentColor }}
      >
        {sticker.caption}
      </span>
    </div>
  );
}
