export type StickerPackId = 'orbit_moods' | 'sarcasm_lab' | 'chaos_vibes';

export interface StickerDef {
  id: string;
  pack: StickerPackId;
  label: string;
  caption: string;
  primaryColor: string;
  accentColor: string;
  bgColor: string;
  motif:
    | 'coffee'
    | 'mic_drop'
    | 'galaxy_brain'
    | 'shipped'
    | 'zero_sleep'
    | 'touch_grass'
    | 'approved'
    | 'loading'
    | 'sure_jan'
    | 'slow_clap'
    | 'plot_twist'
    | 'per_my_last'
    | 'respectfully_no'
    | 'tech_debt'
    | 'not_my_circus'
    | 'could_be_worse'
    | 'dumpster_fire'
    | 'full_send'
    | 'vibe_check'
    | 'ghost_mode'
    | 'main_character'
    | 'peak_cinema'
    | 'panic_mode'
    | 'crying_laughing';
}

export const STICKER_PACKS: Array<{ id: StickerPackId; name: string }> = [
  { id: 'orbit_moods', name: 'Orbit Moods' },
  { id: 'sarcasm_lab', name: 'Sarcasm Lab' },
  { id: 'chaos_vibes', name: 'Chaos & Vibes' },
];

export const STICKERS: StickerDef[] = [
  // Orbit Moods
  {
    id: 'orbit-coffee',
    pack: 'orbit_moods',
    label: 'Existential Coffee',
    caption: 'FUELING...',
    primaryColor: '#f59e0b',
    accentColor: '#fde68a',
    bgColor: '#251709',
    motif: 'coffee',
  },
  {
    id: 'orbit-mic-drop',
    pack: 'orbit_moods',
    label: 'Mic Drop',
    caption: 'CASE CLOSED',
    primaryColor: '#8b5cf6',
    accentColor: '#22d3ee',
    bgColor: '#15102b',
    motif: 'mic_drop',
  },
  {
    id: 'orbit-galaxy-brain',
    pack: 'orbit_moods',
    label: 'Galaxy Brain',
    caption: '200 IQ MOVE',
    primaryColor: '#22d3ee',
    accentColor: '#c084fc',
    bgColor: '#0b1929',
    motif: 'galaxy_brain',
  },
  {
    id: 'orbit-shipped',
    pack: 'orbit_moods',
    label: 'Shipped It',
    caption: 'NO TESTS NEEDED*',
    primaryColor: '#34d399',
    accentColor: '#60a5fa',
    bgColor: '#09221a',
    motif: 'shipped',
  },
  {
    id: 'orbit-zero-sleep',
    pack: 'orbit_moods',
    label: 'Zero Sleep',
    caption: '3AM ENERGY',
    primaryColor: '#a78bfa',
    accentColor: '#f472b6',
    bgColor: '#18112b',
    motif: 'zero_sleep',
  },
  {
    id: 'orbit-touch-grass',
    pack: 'orbit_moods',
    label: 'Touch Grass',
    caption: 'GO OUTSIDE',
    primaryColor: '#4ade80',
    accentColor: '#facc15',
    bgColor: '#0c2314',
    motif: 'touch_grass',
  },
  {
    id: 'orbit-approved',
    pack: 'orbit_moods',
    label: 'Certified Valid',
    caption: 'APPROVED',
    primaryColor: '#22d3ee',
    accentColor: '#34d399',
    bgColor: '#082026',
    motif: 'approved',
  },
  {
    id: 'orbit-loading',
    pack: 'orbit_moods',
    label: 'Brain Buffering',
    caption: 'LOADING 99%',
    primaryColor: '#60a5fa',
    accentColor: '#a78bfa',
    bgColor: '#0e172a',
    motif: 'loading',
  },

  // Sarcasm Lab
  {
    id: 'sass-sure-jan',
    pack: 'sarcasm_lab',
    label: 'Sure, Totally',
    caption: 'OH REALLY?',
    primaryColor: '#f472b6',
    accentColor: '#fbbf24',
    bgColor: '#270f21',
    motif: 'sure_jan',
  },
  {
    id: 'sass-slow-clap',
    pack: 'sarcasm_lab',
    label: 'Slow Clap',
    caption: 'BRAVO.',
    primaryColor: '#fbbf24',
    accentColor: '#f97316',
    bgColor: '#261808',
    motif: 'slow_clap',
  },
  {
    id: 'sass-plot-twist',
    pack: 'sarcasm_lab',
    label: 'Plot Twist',
    caption: 'PLOT TWIST!',
    primaryColor: '#c084fc',
    accentColor: '#f43f5e',
    bgColor: '#22102c',
    motif: 'plot_twist',
  },
  {
    id: 'sass-per-my-last',
    pack: 'sarcasm_lab',
    label: 'Per My Last Text',
    caption: 'READ ABOVE',
    primaryColor: '#38bdf8',
    accentColor: '#818cf8',
    bgColor: '#0c1b2e',
    motif: 'per_my_last',
  },
  {
    id: 'sass-respectfully-no',
    pack: 'sarcasm_lab',
    label: 'Respectfully No',
    caption: 'HARD PASS',
    primaryColor: '#fb7185',
    accentColor: '#fda4af',
    bgColor: '#290d16',
    motif: 'respectfully_no',
  },
  {
    id: 'sass-tech-debt',
    pack: 'sarcasm_lab',
    label: 'Future Me Problem',
    caption: 'LATER PROBLEM',
    primaryColor: '#f59e0b',
    accentColor: '#ef4444',
    bgColor: '#261409',
    motif: 'tech_debt',
  },
  {
    id: 'sass-not-my-circus',
    pack: 'sarcasm_lab',
    label: 'Not My Circus',
    caption: 'OBSERVING ONLY',
    primaryColor: '#a78bfa',
    accentColor: '#38bdf8',
    bgColor: '#16142e',
    motif: 'not_my_circus',
  },
  {
    id: 'sass-could-be-worse',
    pack: 'sarcasm_lab',
    label: 'Could Be Worse',
    caption: 'THIS IS FINE',
    primaryColor: '#fb923c',
    accentColor: '#facc15',
    bgColor: '#29150a',
    motif: 'could_be_worse',
  },

  // Chaos & Vibes
  {
    id: 'chaos-dumpster-fire',
    pack: 'chaos_vibes',
    label: 'Cosmic Bonfire',
    caption: 'PURE CHAOS',
    primaryColor: '#f97316',
    accentColor: '#facc15',
    bgColor: '#291207',
    motif: 'dumpster_fire',
  },
  {
    id: 'chaos-full-send',
    pack: 'chaos_vibes',
    label: 'Full Send',
    caption: 'FULL SEND!',
    primaryColor: '#22d3ee',
    accentColor: '#8b5cf6',
    bgColor: '#0b1b2b',
    motif: 'full_send',
  },
  {
    id: 'chaos-vibe-check',
    pack: 'chaos_vibes',
    label: 'Vibe Check',
    caption: 'VIBE CHECK',
    primaryColor: '#ec4899',
    accentColor: '#22d3ee',
    bgColor: '#250e23',
    motif: 'vibe_check',
  },
  {
    id: 'chaos-ghost-mode',
    pack: 'chaos_vibes',
    label: 'Ghost Mode',
    caption: 'BRB VANISHING',
    primaryColor: '#cbd5e1',
    accentColor: '#818cf8',
    bgColor: '#131629',
    motif: 'ghost_mode',
  },
  {
    id: 'chaos-main-character',
    pack: 'chaos_vibes',
    label: 'Main Character',
    caption: 'MAIN ENERGY',
    primaryColor: '#eab308',
    accentColor: '#f472b6',
    bgColor: '#241a08',
    motif: 'main_character',
  },
  {
    id: 'chaos-peak-cinema',
    pack: 'chaos_vibes',
    label: 'Peak Cinema',
    caption: 'ABSOLUTE CINEMA',
    primaryColor: '#a855f7',
    accentColor: '#38bdf8',
    bgColor: '#1a0f2b',
    motif: 'peak_cinema',
  },
  {
    id: 'chaos-panic-mode',
    pack: 'chaos_vibes',
    label: 'Alarm Ringing',
    caption: 'WAIT A MINUTE',
    primaryColor: '#ef4444',
    accentColor: '#fbbf24',
    bgColor: '#2b0b0e',
    motif: 'panic_mode',
  },
  {
    id: 'chaos-crying-laughing',
    pack: 'chaos_vibes',
    label: 'Unwell Laughing',
    caption: 'I AM SCREAMING',
    primaryColor: '#facc15',
    accentColor: '#38bdf8',
    bgColor: '#241d09',
    motif: 'crying_laughing',
  },
];

export function getStickerById(id: string | undefined | null): StickerDef | null {
  if (!id) return null;
  return STICKERS.find((s) => s.id === id) ?? null;
}

export interface EmojiEntry {
  char: string;
  name: string;
  keywords: string;
}

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: EmojiEntry[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Smileys & Moods',
    icon: '😎',
    emojis: [
      { char: '😀', name: 'grinning face', keywords: 'happy smile joy' },
      { char: '😄', name: 'grinning smile', keywords: 'happy laugh cheerful' },
      { char: '😂', name: 'tears of joy', keywords: 'laugh lol funny crying' },
      { char: '🤣', name: 'rolling laughing', keywords: 'rofl lmao funny' },
      { char: '🥹', name: 'holding back tears', keywords: 'emotional proud cute' },
      { char: '😊', name: 'blushing smile', keywords: 'warm sweet happy' },
      { char: '😉', name: 'wink', keywords: 'flirt playful tease' },
      { char: '😌', name: 'relieved', keywords: 'calm peaceful chill' },
      { char: '😍', name: 'heart eyes', keywords: 'love adore crush' },
      { char: '🥰', name: 'smiling hearts', keywords: 'love cozy adore' },
      { char: '😘', name: 'blowing kiss', keywords: 'love kiss' },
      { char: '🤪', name: 'zany face', keywords: 'chaotic goofy silly' },
      { char: '😜', name: 'winking tongue', keywords: 'playful cheeky' },
      { char: '🤨', name: 'raised eyebrow', keywords: 'skeptical doubt sus' },
      { char: '🧐', name: 'monocle', keywords: 'inspect smart detective' },
      { char: '🤓', name: 'nerd face', keywords: 'geek smart glasses' },
      { char: '😎', name: 'sunglasses cool', keywords: 'cool vibe slick' },
      { char: '🥸', name: 'disguise', keywords: 'incognito sneaky' },
      { char: '😏', name: 'smirk', keywords: 'sarcastic smug sly' },
      { char: '😒', name: 'unamused', keywords: 'dry annoyed whatever' },
      { char: '🙄', name: 'eye roll', keywords: 'sarcasm annoyed whatever' },
      { char: '😬', name: 'grimace', keywords: 'awkward yikes cringe' },
      { char: '🫠', name: 'melting face', keywords: 'cringe overwhelmed hot' },
      { char: '🤐', name: 'zipper mouth', keywords: 'quiet secret mute' },
      { char: '🤫', name: 'shushing', keywords: 'secret quiet shh' },
      { char: '🤔', name: 'thinking', keywords: 'hmm wonder ponder' },
      { char: '🫡', name: 'salute', keywords: 'respect yes sir' },
      { char: '😴', name: 'sleeping', keywords: 'tired nap zzz' },
      { char: '🥱', name: 'yawning', keywords: 'bored sleepy' },
      { char: '🤯', name: 'exploding head', keywords: 'mindblown shock wow' },
      { char: '😳', name: 'flushed', keywords: 'shocked embarrassed oops' },
      { char: '🥺', name: 'pleading', keywords: 'please puppy eyes' },
      { char: '😭', name: 'loudly crying', keywords: 'sob sad funny overwhelmed' },
      { char: '😤', name: 'steam nose', keywords: 'triumph mad huff' },
      { char: '🤬', name: 'cursing', keywords: 'angry rage mad' },
      { char: '😈', name: 'smiling devil', keywords: 'chaos mischievous evil' },
      { char: '💀', name: 'skull', keywords: 'dead laughing roast' },
      { char: '☠️', name: 'skull crossbones', keywords: 'dead rip' },
      { char: '🤡', name: 'clown', keywords: 'fool joke roast' },
      { char: '👻', name: 'ghost', keywords: 'boo spooky vanish' },
      { char: '👽', name: 'alien', keywords: 'space ufo weird' },
      { char: '🤖', name: 'robot', keywords: 'ai bot tech' },
    ],
  },
  {
    id: 'gestures',
    label: 'Hands & Reactions',
    icon: '🙌',
    emojis: [
      { char: '👍', name: 'thumbs up', keywords: 'yes ok agree good' },
      { char: '👎', name: 'thumbs down', keywords: 'no bad disagree' },
      { char: '👏', name: 'clapping', keywords: 'bravo applause slow clap' },
      { char: '🙌', name: 'raising hands', keywords: 'celebrate hooray praise' },
      { char: '🫶', name: 'heart hands', keywords: 'love support appreciate' },
      { char: '🤝', name: 'handshake', keywords: 'deal agree team' },
      { char: '🙏', name: 'folded hands', keywords: 'please thank you pray' },
      { char: '✌️', name: 'peace sign', keywords: 'bye chill victory' },
      { char: '🤞', name: 'crossed fingers', keywords: 'luck hope wish' },
      { char: '🤟', name: 'love you', keywords: 'rock sign' },
      { char: '🤘', name: 'rock on', keywords: 'metal cool concert' },
      { char: '👌', name: 'ok hand', keywords: 'perfect chef kiss' },
      { char: '🤌', name: 'pinched fingers', keywords: 'italian chef kiss perfection' },
      { char: '👋', name: 'waving', keywords: 'hello hi bye' },
      { char: '🫡', name: 'saluting', keywords: 'roger aye' },
      { char: '🤦', name: 'facepalm', keywords: 'smh fail sigh' },
      { char: '🤷', name: 'shrug', keywords: 'idk whatever dunno' },
      { char: '💪', name: 'flexed biceps', keywords: 'strong gym power' },
      { char: '👀', name: 'eyes', keywords: 'look tea drama watching' },
      { char: '🧠', name: 'brain', keywords: 'smart iq think' },
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts & Vibes',
    icon: '💜',
    emojis: [
      { char: '❤️', name: 'red heart', keywords: 'love like' },
      { char: '🩷', name: 'pink heart', keywords: 'love cute' },
      { char: '💜', name: 'purple heart', keywords: 'love sassverse violet' },
      { char: '🩵', name: 'light blue heart', keywords: 'cyan love chill' },
      { char: '🖤', name: 'black heart', keywords: 'dark goth vibe' },
      { char: '🤍', name: 'white heart', keywords: 'pure love' },
      { char: '❤️‍🔥', name: 'heart on fire', keywords: 'passion intense fire' },
      { char: '💔', name: 'broken heart', keywords: 'sad heartbreak rip' },
      { char: '✨', name: 'sparkles', keywords: 'magic shine pretty' },
      { char: '🔥', name: 'fire', keywords: 'lit hot roast awesome' },
      { char: '⚡', name: 'lightning', keywords: 'fast electric energy' },
      { char: '💥', name: 'collision boom', keywords: 'boom impact pow' },
      { char: '💯', name: 'hundred', keywords: '100 facts real true' },
      { char: '💫', name: 'dizzy star', keywords: 'orbit sparkle cosmic' },
      { char: '🌟', name: 'glowing star', keywords: 'star shine' },
      { char: '🌈', name: 'rainbow', keywords: 'pride colorful' },
    ],
  },
  {
    id: 'space',
    label: 'Space & Chaos',
    icon: '🚀',
    emojis: [
      { char: '🚀', name: 'rocket', keywords: 'launch ship moon fast' },
      { char: '🪐', name: 'ringed planet', keywords: 'saturn orbit universe' },
      { char: '🌌', name: 'milky way', keywords: 'galaxy space cosmos' },
      { char: '🌙', name: 'crescent moon', keywords: 'night sleep late' },
      { char: '☀️', name: 'sun', keywords: 'day bright morning' },
      { char: '☄️', name: 'comet', keywords: 'meteor space' },
      { char: '🛸', name: 'flying saucer', keywords: 'ufo alien' },
      { char: '🌋', name: 'volcano', keywords: 'erupt chaos drama' },
      { char: '🌪️', name: 'tornado', keywords: 'chaos storm mess' },
      { char: '🌊', name: 'ocean wave', keywords: 'chill surf vibe' },
      { char: '🦄', name: 'unicorn', keywords: 'magic rare' },
      { char: '🐉', name: 'dragon', keywords: 'epic fire' },
      { char: '🦋', name: 'butterfly', keywords: 'pretty aesthetic' },
      { char: '🐸', name: 'frog', keywords: 'sip tea meme' },
      { char: '🦆', name: 'duck', keywords: 'quack silly' },
      { char: '🐈', name: 'cat', keywords: 'meow pet kitty' },
      { char: '🐶', name: 'dog', keywords: 'puppy pet cute' },
      { char: '🦝', name: 'raccoon', keywords: 'trash chaos cute' },
    ],
  },
  {
    id: 'food',
    label: 'Coffee & Treats',
    icon: '☕',
    emojis: [
      { char: '☕', name: 'hot coffee', keywords: 'espresso caffeine morning' },
      { char: '🧋', name: 'bubble tea', keywords: 'boba drink' },
      { char: '🍵', name: 'matcha tea', keywords: 'tea sip calm' },
      { char: '🍕', name: 'pizza', keywords: 'food dinner slice' },
      { char: '🍔', name: 'burger', keywords: 'food lunch' },
      { char: '🌮', name: 'taco', keywords: 'food tuesday' },
      { char: '🍜', name: 'ramen noodles', keywords: 'soup dinner late' },
      { char: '🍣', name: 'sushi', keywords: 'food dinner' },
      { char: '🍩', name: 'donut', keywords: 'sweet snack' },
      { char: '🍪', name: 'cookie', keywords: 'sweet snack' },
      { char: '🍰', name: 'cake', keywords: 'birthday dessert' },
      { char: '🍿', name: 'popcorn', keywords: 'drama movie cinema' },
      { char: '🥂', name: 'clinking glasses', keywords: 'cheers toast celebrate' },
      { char: '🍻', name: 'beer mugs', keywords: 'cheers drinks' },
    ],
  },
  {
    id: 'objects',
    label: 'Tech, Music & Party',
    icon: '🎧',
    emojis: [
      { char: '🎉', name: 'party popper', keywords: 'celebrate congrats hooray' },
      { char: '🥳', name: 'partying face', keywords: 'birthday celebrate' },
      { char: '🎊', name: 'confetti ball', keywords: 'party celebrate' },
      { char: '🏆', name: 'trophy', keywords: 'win winner champion' },
      { char: '👑', name: 'crown', keywords: 'king queen royalty' },
      { char: '🎧', name: 'headphones', keywords: 'music audio listen' },
      { char: '🎤', name: 'microphone', keywords: 'voice note sing podcast' },
      { char: '🎸', name: 'guitar', keywords: 'music rock' },
      { char: '🎹', name: 'musical keyboard', keywords: 'synth piano music' },
      { char: '🎬', name: 'clapper board', keywords: 'cinema movie film' },
      { char: '📸', name: 'camera flash', keywords: 'photo caught' },
      { char: '💻', name: 'laptop', keywords: 'code work dev' },
      { char: '📱', name: 'mobile phone', keywords: 'call text app' },
      { char: '📞', name: 'telephone', keywords: 'call ring voice' },
      { char: '🛠️', name: 'hammer wrench', keywords: 'build fix debug' },
      { char: '🧪', name: 'test tube', keywords: 'experiment lab' },
      { char: '🔒', name: 'locked', keywords: 'safe secure private' },
      { char: '✅', name: 'check mark', keywords: 'done yes verified' },
      { char: '❌', name: 'cross mark', keywords: 'no wrong nope' },
      { char: '⚠️', name: 'warning', keywords: 'alert caution' },
      { char: '🚩', name: 'red flag', keywords: 'warning sus toxic' },
      { char: '📌', name: 'pushpin', keywords: 'pin important' },
    ],
  },
];
