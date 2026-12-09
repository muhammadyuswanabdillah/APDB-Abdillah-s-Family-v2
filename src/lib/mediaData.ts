import { MusicTrack, RadioStation, YouTubeItem } from '../types/finance';

export const BUILTIN_MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'ambient-acoustic',
    title: 'Senja Akustik Hangat',
    artist: 'Suasana Keluarga · Harmoni Nada',
    durationLabel: 'Loop Tenang',
    mode: 'ambient',
    presetId: 'acoustic',
  },
  {
    id: 'ambient-rain',
    title: 'Hujan Pagi Tenang',
    artist: 'Suasana Alam · Fokus Mencatat',
    durationLabel: 'Loop Tenang',
    mode: 'ambient',
    presetId: 'rain',
  },
  {
    id: 'ambient-piano',
    title: 'Harmoni Piano Lembut',
    artist: 'Relaksasi Rumah · Melodi Pelan',
    durationLabel: 'Loop Tenang',
    mode: 'ambient',
    presetId: 'piano',
  },
  {
    id: 'ambient-night',
    title: 'Ketenangan Malam',
    artist: 'Meditasi Malam · Nada Hangat',
    durationLabel: 'Loop Tenang',
    mode: 'ambient',
    presetId: 'night',
  },
];

export const BUILTIN_RADIO_STATIONS: RadioStation[] = [
  {
    id: 'radio-groovesalad',
    name: 'SomaFM Groove Salad',
    genre: 'Chillout & Ambient',
    country: 'Internasional',
    streamUrl: 'https://ice1.somafm.com/groovesalad-128-mp3',
    description: 'Irama santai dan modern untuk menemani kerja atau rekap keuangan rumah tangga.',
  },
  {
    id: 'radio-swiss-jazz',
    name: 'Radio Swiss Jazz',
    genre: 'Jazz & Soul',
    country: 'Swiss',
    streamUrl: 'https://stream.srg-ssr.ch/m/rsj/mp3_128',
    description: 'Alunan jazz hangat tanpa iklan yang menenangkan sepanjang hari.',
  },
  {
    id: 'radio-swiss-classic',
    name: 'Radio Swiss Classic',
    genre: 'Musik Klasik',
    country: 'Swiss',
    streamUrl: 'https://stream.srg-ssr.ch/m/rsc_de/mp3_128',
    description: 'Komposisi klasik pilihan untuk suasana rumah yang damai dan fokus.',
  },
  {
    id: 'radio-lush',
    name: 'SomaFM Lush',
    genre: 'Vokal & Akustik Santai',
    country: 'Internasional',
    streamUrl: 'https://ice1.somafm.com/lush-128-mp3',
    description: 'Nuansa vokal lembut dan elektronik ringan untuk waktu istirahat keluarga.',
  },
  {
    id: 'radio-folk',
    name: 'SomaFM Folk Forward',
    genre: 'Indie Folk & Akustik',
    country: 'Internasional',
    streamUrl: 'https://ice1.somafm.com/folkfwd-128-mp3',
    description: 'Petikan gitar akustik dan folk segar untuk pagi atau akhir pekan.',
  },
];

export const BUILTIN_YOUTUBE_ITEMS: YouTubeItem[] = [
  {
    id: 'yt-lofi-study',
    title: 'Lofi Hip Hop Radio — Beats to Relax/Study to',
    channel: 'Lofi Girl',
    urlOrId: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    videoId: 'jfKfPfyJRdk',
    category: 'Musik Santai',
  },
  {
    id: 'yt-jazz-cafe',
    title: 'Warm Coffee Shop Jazz Ambience',
    channel: 'Cafe Music BGM',
    urlOrId: 'https://www.youtube.com/watch?v=Dx5qFachd3A',
    videoId: 'Dx5qFachd3A',
    category: 'Jazz & Kafe',
  },
  {
    id: 'yt-nature-rain',
    title: 'Suara Hujan & Alam Menenangkan 4K',
    channel: 'Nature Ambience',
    urlOrId: 'https://www.youtube.com/watch?v=mPZkdNFkNps',
    videoId: 'mPZkdNFkNps',
    category: 'Relaksasi Alam',
  },
];

const CUSTOM_MUSIC_KEY = 'kas_keluarga_custom_music_v1';
const CUSTOM_RADIO_KEY = 'kas_keluarga_custom_radio_v1';
const CUSTOM_YOUTUBE_KEY = 'kas_keluarga_custom_youtube_v1';

export function getCustomMusicTracks(): MusicTrack[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_MUSIC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomMusicTracks(tracks: MusicTrack[]): void {
  try {
    // Only persist URL-based tracks (blob: URLs expire after reload)
    const persistable = tracks.filter((t) => t.audioUrl && !t.audioUrl.startsWith('blob:'));
    window.localStorage.setItem(CUSTOM_MUSIC_KEY, JSON.stringify(persistable));
  } catch {
    // ignore storage errors
  }
}

export function getCustomRadioStations(): RadioStation[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_RADIO_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomRadioStations(stations: RadioStation[]): void {
  try {
    window.localStorage.setItem(CUSTOM_RADIO_KEY, JSON.stringify(stations));
  } catch {
    // ignore storage errors
  }
}

export function getCustomYouTubeItems(): YouTubeItem[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_YOUTUBE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomYouTubeItems(items: YouTubeItem[]): void {
  try {
    window.localStorage.setItem(CUSTOM_YOUTUBE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function parseYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (url.hostname.includes('youtu.be')) {
      const id = url.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    const vParam = url.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      return vParam;
    }
    const pathMatch = url.pathname.match(/\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1];
    }
  } catch {
    // fall through
  }
  return null;
}
