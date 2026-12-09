import { useRef, useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { parseYouTubeVideoId } from '../lib/mediaData';
import { MediaTabKind, MusicTrack, RadioStation, YouTubeItem } from '../types/finance';

export interface ActiveAudioState {
  sourceKind: 'music' | 'radio' | null;
  track: MusicTrack | null;
  station: RadioStation | null;
  isPlaying: boolean;
  buffering: boolean;
  error: string | null;
  volume: number;
  muted: boolean;
  elapsedSec: number;
}

interface MediaViewProps {
  audioState: ActiveAudioState;
  musicTracks: MusicTrack[];
  radioStations: RadioStation[];
  youtubeItems: YouTubeItem[];
  activeYoutubeId: string;
  onPlayTrack: (track: MusicTrack) => void;
  onPlayStation: (station: RadioStation) => void;
  onTogglePlayPause: () => void;
  onStopAudio: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onAddMusicTrack: (track: MusicTrack) => void;
  onDeleteMusicTrack: (id: string) => void;
  onAddRadioStation: (station: RadioStation) => void;
  onDeleteRadioStation: (id: string) => void;
  onSelectYoutube: (videoId: string) => void;
  onAddYoutubeItem: (item: YouTubeItem) => void;
  onDeleteYoutubeItem: (id: string) => void;
}

function formatSeconds(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MediaView({
  audioState,
  musicTracks,
  radioStations,
  youtubeItems,
  activeYoutubeId,
  onPlayTrack,
  onPlayStation,
  onTogglePlayPause,
  onStopAudio,
  onNextTrack,
  onPrevTrack,
  onChangeVolume,
  onToggleMute,
  onAddMusicTrack,
  onDeleteMusicTrack,
  onAddRadioStation,
  onDeleteRadioStation,
  onSelectYoutube,
  onAddYoutubeItem,
  onDeleteYoutubeItem,
}: MediaViewProps) {
  const [subTab, setSubTab] = useState<MediaTabKind>('music');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Add music URL form
  const [showAddMusic, setShowAddMusic] = useState(false);
  const [musicTitle, setMusicTitle] = useState('');
  const [musicArtist, setMusicArtist] = useState('');
  const [musicUrl, setMusicUrl] = useState('');

  // Add radio station form
  const [showAddRadio, setShowAddRadio] = useState(false);
  const [radioName, setRadioName] = useState('');
  const [radioGenre, setRadioGenre] = useState('');
  const [radioUrl, setRadioUrl] = useState('');

  // YouTube input & playlist form
  const [ytInput, setYtInput] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytChannel, setYtChannel] = useState('');
  const [ytError, setYtError] = useState<string | null>(null);

  const activeYouTubeItem =
    youtubeItems.find((y) => y.videoId === activeYoutubeId) || youtubeItems[0] || null;

  function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const objectUrl = URL.createObjectURL(file);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
      const newTrack: MusicTrack = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        artist: 'File Lokal Perangkat',
        durationLabel: 'Audio Lokal',
        mode: 'audio',
        audioUrl: objectUrl,
        isCustom: true,
      };
      onAddMusicTrack(newTrack);
      onPlayTrack(newTrack);
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleSubmitMusicUrl(e: React.FormEvent) {
    e.preventDefault();
    if (!musicTitle.trim() || !musicUrl.trim()) return;
    const track: MusicTrack = {
      id: `url-${Date.now()}`,
      title: musicTitle.trim(),
      artist: musicArtist.trim() || 'Tautan Audio',
      durationLabel: 'Stream Audio',
      mode: 'audio',
      audioUrl: musicUrl.trim(),
      isCustom: true,
    };
    onAddMusicTrack(track);
    onPlayTrack(track);
    setMusicTitle('');
    setMusicArtist('');
    setMusicUrl('');
    setShowAddMusic(false);
  }

  function handleSubmitRadio(e: React.FormEvent) {
    e.preventDefault();
    if (!radioName.trim() || !radioUrl.trim()) return;
    const station: RadioStation = {
      id: `radio-custom-${Date.now()}`,
      name: radioName.trim(),
      genre: radioGenre.trim() || 'Radio Keluarga',
      country: 'Kustom',
      streamUrl: radioUrl.trim(),
      description: 'Stasiun radio streaming tambahan milik keluarga.',
      isCustom: true,
    };
    onAddRadioStation(station);
    onPlayStation(station);
    setRadioName('');
    setRadioGenre('');
    setRadioUrl('');
    setShowAddRadio(false);
  }

  function handlePlayOrSaveYoutube(e: React.FormEvent) {
    e.preventDefault();
    setYtError(null);
    const parsedId = parseYouTubeVideoId(ytInput);
    if (!parsedId) {
      setYtError('Tautan atau ID YouTube tidak dikenali. Contoh: https://youtu.be/jfKfPfyJRdk');
      return;
    }

    // Pause audio/radio when starting a YouTube video to avoid overlapping sound
    if (audioState.isPlaying) {
      onStopAudio();
    }

    const existing = youtubeItems.find((i) => i.videoId === parsedId);
    if (!existing) {
      onAddYoutubeItem({
        id: `yt-${Date.now()}`,
        title: ytTitle.trim() || `Video YouTube (${parsedId})`,
        channel: ytChannel.trim() || 'Daftar Putar Keluarga',
        urlOrId: ytInput.trim(),
        videoId: parsedId,
        category: 'Pilihan Sendiri',
        isCustom: true,
      });
    }
    onSelectYoutube(parsedId);
    setYtInput('');
    setYtTitle('');
    setYtChannel('');
  }

  const currentlyPlayingTitle =
    audioState.sourceKind === 'music'
      ? audioState.track?.title
      : audioState.sourceKind === 'radio'
        ? audioState.station?.name
        : null;

  const currentlyPlayingSub =
    audioState.sourceKind === 'music'
      ? audioState.track?.artist
      : audioState.sourceKind === 'radio'
        ? `${audioState.station?.genre} · ${audioState.station?.country}`
        : null;

  return (
    <div className="space-y-6">
      {/* Top Player Header & Active Audio Deck */}
      <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line-subtle pb-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink">
              Pemutar Musik, Radio & YouTube
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted">
              Putar musik santai, siaran radio online, atau video YouTube. Audio musik & radio tetap berputar saat Anda membuka menu lain.
            </p>
          </div>

          <div className="flex items-center gap-2 p-1 bg-surface-muted rounded-lg self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setSubTab('music')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'music' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Musik</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('radio')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'radio' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Radio</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('youtube')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'youtube' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>YouTube</span>
            </button>
          </div>
        </div>

        {/* Now Playing Console */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-hover border border-line rounded-xl p-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-brand-soft text-brand flex items-center justify-center shrink-0">
              {audioState.sourceKind === 'radio' ? (
                <Radio className="w-5 h-5" />
              ) : (
                <Disc3 className={`w-5 h-5 ${audioState.isPlaying ? 'animate-spin' : ''}`} />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">
                {currentlyPlayingTitle || 'Belum ada audio yang diputar'}
              </p>
              <p className="text-xs text-ink-subtle truncate">
                {audioState.buffering
                  ? 'Menghubungkan siaran audio...'
                  : currentlyPlayingSub || 'Pilih musik atau stasiun radio di bawah untuk memulai'}
                {audioState.isPlaying && audioState.elapsedSec > 0
                  ? ` · ${formatSeconds(audioState.elapsedSec)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrevTrack}
                disabled={audioState.sourceKind !== 'music'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                aria-label="Lagu sebelumnya"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!audioState.sourceKind && musicTracks[0]) {
                    onPlayTrack(musicTracks[0]);
                  } else {
                    onTogglePlayPause();
                  }
                }}
                className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold transition-colors"
                aria-label={audioState.isPlaying ? 'Jeda audio' : 'Putar audio'}
              >
                {audioState.isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Putar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onNextTrack}
                disabled={audioState.sourceKind !== 'music'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                aria-label="Lagu berikutnya"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              {audioState.sourceKind && (
                <button
                  type="button"
                  onClick={onStopAudio}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  aria-label="Hentikan audio"
                  title="Hentikan"
                >
                  <Square className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-ink-muted hover:text-ink rounded-lg transition-colors"
                aria-label={audioState.muted ? 'Bunyikan suara' : 'Bisukan suara'}
              >
                {audioState.muted || audioState.volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioState.muted ? 0 : audioState.volume}
                onChange={(e) => onChangeVolume(Number(e.target.value))}
                aria-label="Volume audio"
                className="w-24 accent-brand cursor-pointer"
              />
            </div>
          </div>
        </div>

        {audioState.error && (
          <div
            className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 rounded-lg px-4 py-2.5 text-xs"
            role="alert"
          >
            {audioState.error}
          </div>
        )}
      </section>

      {/* TAB 1: MUSIK */}
      {subTab === 'music' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div>
              <h3 className="text-base font-semibold text-ink">Daftar Putar Musik</h3>
              <p className="text-xs text-ink-subtle mt-0.5">
                Soundscape relaksasi bawaan siap putar, atau unggah lagu MP3/WAV dari perangkat Anda.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                multiple
                onChange={(e) => handleLocalFiles(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-brand" />
                <span>Unggah Audio Lokal</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddMusic((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddMusic ? 'Tutup Form' : 'Tambah URL Musik'}</span>
              </button>
            </div>
          </div>

          {showAddMusic && (
            <form
              onSubmit={handleSubmitMusicUrl}
              className="p-4 bg-surface-hover border border-line rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Judul lagu..."
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <input
                type="text"
                value={musicArtist}
                onChange={(e) => setMusicArtist(e.target.value)}
                placeholder="Artis / keterangan (opsional)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={musicUrl}
                  onChange={(e) => setMusicUrl(e.target.value)}
                  placeholder="https://.../lagu.mp3"
                  className="flex-1 min-w-0 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap"
                >
                  Simpan
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-line-subtle">
            {musicTracks.map((track, idx) => {
              const isCurrent =
                audioState.sourceKind === 'music' && audioState.track?.id === track.id;
              const playingThis = isCurrent && audioState.isPlaying;
              return (
                <div
                  key={track.id}
                  className={`py-3 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-brand-soft/50' : 'hover:bg-surface-hover'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => (isCurrent ? onTogglePlayPause() : onPlayTrack(track))}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[44px]"
                  >
                    <span className="w-8 h-8 rounded-lg border border-line bg-surface flex items-center justify-center text-xs font-mono text-ink-subtle shrink-0">
                      {playingThis ? (
                        <Pause className="w-3.5 h-3.5 text-brand" />
                      ) : isCurrent ? (
                        <Play className="w-3.5 h-3.5 text-brand" />
                      ) : (
                        String(idx + 1).padStart(2, '0')
                      )}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          isCurrent ? 'text-brand-ink font-semibold' : 'text-ink'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-xs text-ink-subtle truncate">
                        {track.artist} · {track.durationLabel}
                      </p>
                    </div>
                  </button>

                  {track.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteMusicTrack(track.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-lg transition-colors shrink-0"
                      aria-label={`Hapus ${track.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 2: RADIO STREAMING */}
      {subTab === 'radio' && (
        <section className="bg-surface border border-line rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div>
              <h3 className="text-base font-semibold text-ink">Stasiun Radio Streaming</h3>
              <p className="text-xs text-ink-subtle mt-0.5">
                Dengarkan siaran radio langsung atau tambahkan URL streaming HTTPS radio favorit keluarga Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddRadio((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddRadio ? 'Tutup Form' : 'Tambah Stasiun Radio'}</span>
            </button>
          </div>

          {showAddRadio && (
            <form
              onSubmit={handleSubmitRadio}
              className="p-4 bg-surface-hover border border-line rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                value={radioName}
                onChange={(e) => setRadioName(e.target.value)}
                placeholder="Nama stasiun (mis. Radio Keluarga)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <input
                type="text"
                value={radioGenre}
                onChange={(e) => setRadioGenre(e.target.value)}
                placeholder="Genre (mis. Pop, Jazz, Berita)"
                className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
              />
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={radioUrl}
                  onChange={(e) => setRadioUrl(e.target.value)}
                  placeholder="https://.../stream"
                  className="flex-1 min-w-0 px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] text-xs font-medium text-white bg-brand hover:bg-brand-hover rounded-lg whitespace-nowrap"
                >
                  Simpan
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {radioStations.map((station) => {
              const isCurrent =
                audioState.sourceKind === 'radio' && audioState.station?.id === station.id;
              const playingThis = isCurrent && audioState.isPlaying;
              return (
                <div
                  key={station.id}
                  className={`p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
                    isCurrent
                      ? 'border-brand bg-brand-soft/40'
                      : 'border-line bg-surface hover:bg-surface-hover'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-ink truncate">{station.name}</h4>
                        <p className="text-xs text-ink-subtle">
                          {station.genre} · {station.country}
                        </p>
                      </div>
                      {station.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteRadioStation(station.id)}
                          className="p-1.5 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md"
                          aria-label={`Hapus stasiun ${station.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{station.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-line-subtle">
                    <span className="text-[11px] font-mono text-ink-subtle truncate max-w-[180px]">
                      {playingThis ? 'Sedang mengudara' : isCurrent ? 'Dijeda' : 'Siap diputar'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        isCurrent ? onTogglePlayPause() : onPlayStation(station)
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg transition-colors ${
                        playingThis
                          ? 'bg-brand text-white'
                          : 'bg-surface border border-line text-ink hover:bg-surface-muted'
                      }`}
                    >
                      {playingThis ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Jeda</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Dengarkan</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: YOUTUBE PLAYER */}
      {subTab === 'youtube' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-surface border border-line rounded-xl p-4 sm:p-5 space-y-4">
            {activeYouTubeItem ? (
              <>
                <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-950 border border-line">
                  <iframe
                    key={activeYouTubeItem.videoId}
                    src={`https://www.youtube.com/embed/${activeYouTubeItem.videoId}?rel=0`}
                    title={activeYouTubeItem.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full border-0"
                  />
                </div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-ink">
                      {activeYouTubeItem.title}
                    </h3>
                    <p className="text-xs text-ink-subtle mt-0.5">
                      {activeYouTubeItem.channel} · {activeYouTubeItem.category}
                    </p>
                  </div>
                  <a
                    href={`https://www.youtube.com/watch?v=${activeYouTubeItem.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-ink bg-surface border border-line hover:bg-surface-hover rounded-lg transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka di YouTube</span>
                  </a>
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-sm text-ink-subtle">
                Tempelkan tautan YouTube di sebelah kanan untuk memulai pemutaran.
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-surface border border-line rounded-xl p-5 space-y-5">
            <form onSubmit={handlePlayOrSaveYoutube} className="space-y-3 border-b border-line-subtle pb-4">
              <h3 className="text-sm font-semibold text-ink">Putar & Simpan Video YouTube</h3>
              <input
                type="text"
                required
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                placeholder="Tempel URL YouTube atau ID Video..."
                className="w-full px-3 py-2.5 min-h-[44px] text-xs text-ink bg-surface border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={ytTitle}
                  onChange={(e) => setYtTitle(e.target.value)}
                  placeholder="Judul (opsional)"
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
                <input
                  type="text"
                  value={ytChannel}
                  onChange={(e) => setYtChannel(e.target.value)}
                  placeholder="Channel (opsional)"
                  className="px-3 py-2 min-h-[40px] text-xs text-ink bg-surface border border-line rounded-lg"
                />
              </div>
              {ytError && (
                <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                  {ytError}
                </p>
              )}
              <button
                type="submit"
                className="w-full px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-lg transition-colors"
              >
                Putar Video Sekarang
              </button>
            </form>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink-muted">Daftar Putar YouTube</p>
              <div className="divide-y divide-line-subtle">
                {youtubeItems.map((item) => {
                  const active = activeYouTubeItem?.videoId === item.videoId;
                  return (
                    <div
                      key={item.id}
                      className={`py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-2 ${
                        active ? 'bg-brand-soft/50' : 'hover:bg-surface-hover'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (audioState.isPlaying) onStopAudio();
                          onSelectYoutube(item.videoId);
                        }}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p
                          className={`text-xs font-semibold truncate ${
                            active ? 'text-brand-ink' : 'text-ink'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-ink-subtle truncate">
                          {item.channel} · {item.category}
                        </p>
                      </button>
                      {item.isCustom && (
                        <button
                          type="button"
                          onClick={() => onDeleteYoutubeItem(item.id)}
                          className="p-2 text-ink-subtle hover:text-red-600 dark:hover:text-red-400 rounded-md shrink-0"
                          aria-label={`Hapus ${item.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
