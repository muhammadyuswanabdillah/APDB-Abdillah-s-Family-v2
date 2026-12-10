import {
  MusicTrack,
  RadioStation,
  StreamingLinkItem,
  StreamingPlaybackKind,
  YouTubeItem,
} from '../types/finance';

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

export const BUILTIN_STREAMING_LINKS: StreamingLinkItem[] = [
  {
    id: 'tv-tvri-klik',
    title: 'TVRI Klik (Nasional & Daerah)',
    provider: 'LPP TVRI',
    category: 'tv_indonesia',
    region: 'Indonesia',
    url: 'https://klik.tvri.go.id/',
    description: 'Siaran langsung resmi TVRI Nasional, TVRI Sport, TVRI World, dan stasiun TVRI daerah secara gratis.',
  },
  {
    id: 'tv-kompastv',
    title: 'KompasTV Live Streaming',
    provider: 'KompasTV',
    category: 'tv_indonesia',
    region: 'Indonesia',
    url: 'https://www.kompas.tv/live',
    description: 'Siaran berita nasional, dialog, dan program dokumenter resmi 24 jam tanpa langganan.',
  },
  {
    id: 'tv-cnn-id',
    title: 'CNN Indonesia TV Live',
    provider: 'CNN Indonesia',
    category: 'tv_indonesia',
    region: 'Indonesia',
    url: 'https://www.cnnindonesia.com/tv',
    description: 'Liputan berita terkini ekonomi, nasional, dan dunia dari kanal resmi CNN Indonesia.',
  },
  {
    id: 'tv-metrotv',
    title: 'MetroTV News Live',
    provider: 'MetroTV',
    category: 'tv_indonesia',
    region: 'Indonesia',
    url: 'https://www.metrotvnews.com/live',
    description: 'Siaran langsung portal berita nasional, bisnis, dan program publik MetroTV.',
  },
  {
    id: 'tv-vidio-fta',
    title: 'Vidio — TV Nasional Gratis',
    provider: 'Vidio',
    category: 'tv_indonesia',
    region: 'Indonesia',
    url: 'https://www.vidio.com/live',
    description: 'Akses resmi saluran TV nasional gratis (SCTV, Indosiar, Moji, RTV, dan TV berita lokal).',
  },
  {
    id: 'tv-rctiplus',
    title: 'RCTI+ Live TV (RCTI, MNCTV, GTV, iNews)',
    provider: 'RCTI+',
    category: 'tv_indonesia',
    region: 'Indonesia',
    url: 'https://www.rctiplus.com/tv',
    description: 'Siaran langsung TV gratis jaringan MNC Group langsung dari situs resminya.',
  },
  {
    id: 'tv-aljazeera-yt',
    title: 'Al Jazeera English Live 24/7',
    provider: 'YouTube Resmi',
    category: 'tv_berita_dunia',
    region: 'Global',
    url: 'https://www.youtube.com/watch?v=gCNeDWCI0vo',
    youtubeVideoId: 'gCNeDWCI0vo',
    description: 'Siaran berita internasional 24 jam berbahasa Inggris yang bisa diputar langsung di aplikasi.',
  },
  {
    id: 'tv-dwnews-yt',
    title: 'DW News Live (Jerman / Internasional)',
    provider: 'YouTube Resmi',
    category: 'tv_berita_dunia',
    region: 'Global',
    url: 'https://www.youtube.com/watch?v=LuKwFajn37U',
    youtubeVideoId: 'LuKwFajn37U',
    description: 'Siaran berita global, dokumenter sains, dan ekonomi internasional gratis 24 jam.',
  },
  {
    id: 'tv-france24-yt',
    title: 'France 24 English Live',
    provider: 'YouTube Resmi',
    category: 'tv_berita_dunia',
    region: 'Global',
    url: 'https://www.youtube.com/watch?v=Ap-UM1O9RBU',
    youtubeVideoId: 'Ap-UM1O9RBU',
    description: 'Kanal berita dunia berbahasa Inggris dari jaringan penyiaran publik Prancis.',
  },
  {
    id: 'edu-nasa-plus',
    title: 'NASA+ (Sains & Dokumenter Antariksa)',
    provider: 'NASA Resmi',
    category: 'edukasi_anak',
    region: 'Global',
    url: 'https://plus.nasa.gov/',
    description: 'Tontonan edukasi antariksa, peluncuran roket live, dan dokumenter keluarga gratis tanpa iklan.',
  },
  {
    id: 'edu-rtv-yt',
    title: 'RTV & Tontonan Ramah Anak Resmi',
    provider: 'YouTube Resmi',
    category: 'edukasi_anak',
    region: 'Indonesia',
    url: 'https://www.youtube.com/@RajawaliTelevisi',
    description: 'Kanal resmi Rajawali Televisi untuk cuplikan dan program hiburan ramah keluarga.',
  },
  {
    id: 'anime-muse-koleksi',
    title: 'Muse ID Koleksi — Anime Sub Indo Resmi',
    provider: 'Muse Indonesia',
    category: 'film_gratis',
    region: 'Indonesia',
    url: 'https://www.youtube.com/channel/UCjcAfwNEjkXA352e2uMt5Jg',
    embedUrl: 'https://www.youtube.com/embed/videoseries?list=UUjcAfwNEjkXA352e2uMt5Jg',
    description: 'Koleksi episode anime resmi berlisensi dengan subtitle Indonesia — langsung putar di aplikasi.',
  },
  {
    id: 'anime-muse-dub',
    title: 'Muse ID Dub TV — Anime Dubbing Indonesia',
    provider: 'Muse Indonesia',
    category: 'edukasi_anak',
    region: 'Indonesia',
    url: 'https://www.youtube.com/channel/UCp7MA1u3CgxnfRC8b20oiXw',
    embedUrl: 'https://www.youtube.com/embed/videoseries?list=UUp7MA1u3CgxnfRC8b20oiXw',
    description: 'Tayangan anime resmi berlisensi dengan sulih suara (dubbing) Bahasa Indonesia, ramah ditonton di aplikasi.',
  },
  {
    id: 'anime-muse-main',
    title: 'Muse Indonesia (Kanal Utama YouTube Resmi)',
    provider: 'Muse Indonesia',
    category: 'film_gratis',
    region: 'Indonesia',
    url: 'https://www.youtube.com/@MuseIndonesia',
    description: 'Kanal utama anime musiman resmi & gratis dengan subtitle Indonesia. Salin link playlist/videonya ke pemutar.',
  },
  {
    id: 'anime-anione-id',
    title: 'Ani-One Indonesia (Anime Resmi Sub Indo)',
    provider: 'Medialink',
    category: 'film_gratis',
    region: 'Indonesia',
    url: 'https://www.youtube.com/@AniOneID',
    description: 'Kanal resmi Medialink untuk anime berlisensi gratis dengan subtitle dan pilihan dub Indonesia.',
  },
  {
    id: 'anime-anione-asia',
    title: 'Ani-One Asia (Anime Resmi Gratis)',
    provider: 'Medialink',
    category: 'film_gratis',
    region: 'Asia',
    url: 'https://www.youtube.com/@AniOneAsia',
    description: 'Katalog anime legal Asia resmi di YouTube; tempel link playlist atau episode ke pemutar untuk ditonton di sini.',
  },
  {
    id: 'anime-bstation',
    title: 'Bstation / Bilibili TV (Anime Legal Gratis)',
    provider: 'Bstation',
    category: 'film_gratis',
    region: 'Indonesia',
    url: 'https://www.bilibili.tv/id/anime',
    description: 'Platform streaming anime berlisensi resmi di Indonesia dengan pilihan tontonan gratis.',
  },
  {
    id: 'film-archive-bigbuckbunny',
    title: 'Big Buck Bunny (Animasi Keluarga Full HD)',
    provider: 'Internet Archive',
    category: 'edukasi_anak',
    region: 'Open Source',
    url: 'https://archive.org/details/BigBuckBunny',
    embedUrl: 'https://archive.org/embed/BigBuckBunny',
    description: 'Film pendek animasi keluarga 3D dari Blender Foundation — putar langsung di dalam aplikasi.',
  },
  {
    id: 'film-archive-gulliver',
    title: "Gulliver's Travels (1939 · Animasi Klasik)",
    provider: 'Internet Archive',
    category: 'film_gratis',
    region: 'Domain Publik',
    url: 'https://archive.org/details/gullivers_travels',
    embedUrl: 'https://archive.org/embed/gullivers_travels',
    description: 'Film animasi keluarga klasik adaptasi novel legendaris, dapat diputar langsung di aplikasi.',
  },
  {
    id: 'film-archive-charade',
    title: 'Charade (1963 · Audrey Hepburn & Cary Grant)',
    provider: 'Internet Archive',
    category: 'film_gratis',
    region: 'Domain Publik',
    url: 'https://archive.org/details/Charade',
    embedUrl: 'https://archive.org/embed/Charade',
    description: 'Film misteri romantis klasik Hollywood berstatus domain publik — tonton langsung di sini.',
  },
  {
    id: 'film-archive-hisgirlfriday',
    title: 'His Girl Friday (1940 · Komedi Klasik)',
    provider: 'Internet Archive',
    category: 'film_gratis',
    region: 'Domain Publik',
    url: 'https://archive.org/details/his_girl_friday',
    embedUrl: 'https://archive.org/embed/his_girl_friday',
    description: 'Film komedi klasik karya Howard Hawks berstatus domain publik — putar langsung di sini.',
  },
  {
    id: 'film-plex-free',
    title: 'Plex Free Movies & Live TV',
    provider: 'Plex',
    category: 'film_gratis',
    region: 'Global',
    url: 'https://watch.plex.tv/',
    description: 'Ribuan film, serial, dan saluran TV gratis legal berbasis iklan (FAST) tanpa biaya langganan.',
  },
  {
    id: 'film-tubi',
    title: 'Tubi — Film & Serial Gratis Legal',
    provider: 'Tubi TV',
    category: 'film_gratis',
    region: 'Global',
    url: 'https://tubitv.com/',
    description: 'Layanan streaming film dan animasi gratis legal dengan iklan resmi (akses bergantung wilayah).',
  },
  {
    id: 'film-pluto',
    title: 'Pluto TV (Saluran Film & Hiburan Gratis)',
    provider: 'Pluto TV',
    category: 'film_gratis',
    region: 'Global',
    url: 'https://pluto.tv/',
    description: 'Ratusan kanal TV tematik film, dokumenter, dan komedi gratis tanpa kartu kredit.',
  },
  {
    id: 'film-yt-free',
    title: 'YouTube Movies & Shows (Gratis dengan Iklan)',
    provider: 'YouTube Resmi',
    category: 'film_gratis',
    region: 'Global',
    url: 'https://www.youtube.com/feed/storefront?bp=ogUCKAI%3D',
    description: 'Katalog film resmi berlisensi di YouTube yang dapat ditonton gratis dengan dukungan iklan.',
  },
  {
    id: 'film-internet-archive',
    title: 'Internet Archive — Katalog Film Klasik Lengkap',
    provider: 'Archive.org',
    category: 'film_gratis',
    region: 'Domain Publik',
    url: 'https://archive.org/details/feature_films',
    description: 'Jelajahi ribuan film klasik, animasi retro, dan dokumenter sejarah berstatus domain publik gratis.',
  },
];

const CUSTOM_STREAMING_KEY = 'kas_keluarga_custom_streaming_v1';

export function sanitizeExternalHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getCustomStreamingLinks(): StreamingLinkItem[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_STREAMING_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomStreamingLinks(items: StreamingLinkItem[]): void {
  try {
    window.localStorage.setItem(CUSTOM_STREAMING_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function parseYouTubeChannelId(input: string): string | null {
  try {
    const parsed = new URL(input.trim().startsWith('http') ? input.trim() : `https://${input.trim()}`);
    if (!parsed.hostname.includes('youtube.com')) return null;
    const match = parsed.pathname.match(/\/channel\/(UC[a-zA-Z0-9_-]{20,})/);
    return match && match[1] ? match[1] : null;
  } catch {
    return null;
  }
}

export function parseYouTubePlaylistId(input: string): string | null {
  try {
    const parsed = new URL(input.trim().startsWith('http') ? input.trim() : `https://${input.trim()}`);
    if (!parsed.hostname.includes('youtube.com') && !parsed.hostname.includes('youtu.be')) {
      return null;
    }
    const listId = parsed.searchParams.get('list');
    if (listId && /^[a-zA-Z0-9_-]{10,}$/.test(listId)) {
      return listId;
    }
  } catch {
    // ignore
  }
  return null;
}

export function parseArchiveOrgEmbedUrl(input: string): string | null {
  try {
    const parsed = new URL(input.trim());
    if (!parsed.hostname.endsWith('archive.org')) return null;
    const detailsMatch = parsed.pathname.match(/^\/(?:details|embed)\/([^/?#]+)/);
    if (!detailsMatch || !detailsMatch[1]) return null;
    const slug = detailsMatch[1];
    // Collection hubs (like feature_films) are browse directories, not single playable items
    if (slug === 'feature_films' || slug === 'animationandcartoons' || slug === 'vintage_cartoons') {
      return null;
    }
    return `https://archive.org/embed/${slug}`;
  } catch {
    return null;
  }
}

export function resolveInAppPlayback(item: StreamingLinkItem): {
  kind: StreamingPlaybackKind;
  src: string;
} {
  const candidateStream = sanitizeExternalHttpUrl(item.streamUrl || item.url);
  if (candidateStream) {
    try {
      const u = new URL(candidateStream);
      const lowerPath = u.pathname.toLowerCase();
      if (lowerPath.endsWith('.m3u8') || u.search.toLowerCase().includes('.m3u8')) {
        return { kind: 'hls', src: candidateStream };
      }
      if (
        lowerPath.endsWith('.mp4') ||
        lowerPath.endsWith('.webm') ||
        lowerPath.endsWith('.ogg') ||
        lowerPath.endsWith('.mov')
      ) {
        return { kind: 'video', src: candidateStream };
      }
    } catch {
      // fall through
    }
  }

  const safeEmbed = item.embedUrl ? sanitizeExternalHttpUrl(item.embedUrl) : null;
  if (safeEmbed) {
    return { kind: 'embed', src: safeEmbed };
  }

  const ytVid = item.youtubeVideoId || parseYouTubeVideoId(item.url);
  if (ytVid) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${ytVid}?autoplay=1&rel=0`,
    };
  }

  const ytPlaylist = parseYouTubePlaylistId(item.url);
  if (ytPlaylist) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/videoseries?list=${ytPlaylist}&autoplay=1`,
    };
  }

  const ytChannel = parseYouTubeChannelId(item.url);
  if (ytChannel) {
    const uploadsPlaylistId = `UU${ytChannel.slice(2)}`;
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/videoseries?list=${uploadsPlaylistId}&autoplay=1`,
    };
  }

  const archiveEmbed = parseArchiveOrgEmbedUrl(item.url);
  if (archiveEmbed) {
    return { kind: 'embed', src: archiveEmbed };
  }

  return {
    kind: 'external',
    src: sanitizeExternalHttpUrl(item.url) || '',
  };
}

export function parseM3uPlaylist(rawText: string, maxItems = 80): StreamingLinkItem[] {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim());
  const results: StreamingLinkItem[] = [];
  const seenUrls = new Set<string>();
  let pendingTitle = '';
  let pendingGroup = '';

  for (const line of lines) {
    if (!line) continue;
    if (line.startsWith('#EXTINF')) {
      const commaIdx = line.lastIndexOf(',');
      pendingTitle = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Saluran TV';
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      pendingGroup = groupMatch && groupMatch[1] ? groupMatch[1].trim() : '';
      continue;
    }
    if (line.startsWith('#')) continue;

    // Only keep HTTPS URLs so in-app player works cleanly on HTTPS without mixed-content block
    const safe = sanitizeExternalHttpUrl(line);
    if (!safe || !safe.startsWith('https://')) {
      pendingTitle = '';
      pendingGroup = '';
      continue;
    }
    if (seenUrls.has(safe)) {
      pendingTitle = '';
      pendingGroup = '';
      continue;
    }
    seenUrls.add(safe);

    const title = pendingTitle || `Saluran TV ${results.length + 1}`;
    const lowerGroup = pendingGroup.toLowerCase();
    const category =
      lowerGroup.includes('kids') || lowerGroup.includes('anim') || lowerGroup.includes('edu')
        ? 'edukasi_anak'
        : lowerGroup.includes('movie') || lowerGroup.includes('film')
          ? 'film_gratis'
          : lowerGroup.includes('news')
            ? 'tv_berita_dunia'
            : 'tv_indonesia';

    results.push({
      id: `m3u-${Date.now()}-${results.length}`,
      title,
      provider: pendingGroup || 'Playlist HLS (.m3u8)',
      category,
      region: 'Live HLS',
      url: safe,
      streamUrl: safe,
      description: 'Saluran TV streaming langsung (.m3u8) yang diputar di pemutar internal aplikasi.',
      isCustom: true,
    });

    pendingTitle = '';
    pendingGroup = '';
    if (results.length >= maxItems) break;
  }

  return results;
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
