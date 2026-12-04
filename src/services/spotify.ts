import type { Song } from '../types';
import { formatSongLabel, normalizeExternalUrl } from '../utils/date';

export type SpotifyResourceType = 'playlist' | 'album' | 'track';

export interface SpotifyTarget {
  type: SpotifyResourceType;
  id: string;
  embedUrl: string;
  canonicalUrl: string;
}

export interface SpotifyTrackItem {
  title: string;
  artist: string;
  label: string;
}

export interface SpotifyImportResult {
  playlistName: string;
  type: SpotifyResourceType;
  tracks: SpotifyTrackItem[];
  maybeTruncatedAt100: boolean;
}

export interface MergeFutureTracksResult {
  nextFutureSongIds: string[];
  nextFutureSongsCustom: string[];
  addedLibraryCount: number;
  addedCustomCount: number;
  addedTotalCount: number;
  skippedCount: number;
}

class SpotifyFatalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpotifyFatalError';
  }
}

const SPOTIFY_URL_REGEX =
  /(?:https?:\/\/)?(?:open|play)\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:intl-[a-z-]+\/)?(?:user\/[^/?#\s)]+\/)?(playlist|album|track)\/([a-zA-Z0-9]{10,40})/i;

const SPOTIFY_URI_REGEX =
  /^spotify:(?:user:[^:]+:)?(playlist|album|track):([a-zA-Z0-9]{10,40})$/i;

const SPOTIFY_SHORT_URL_REGEX =
  /(?:https?:\/\/)?(?:spotify\.link|spoti\.fi|spotify\.app\.link)\/[^\s?#]+/i;

export function parseSpotifyUrl(raw?: string): SpotifyTarget | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(SPOTIFY_URL_REGEX);
  const uriMatch = !urlMatch ? trimmed.match(SPOTIFY_URI_REGEX) : null;
  const match = urlMatch || uriMatch;
  if (!match) return null;

  const type = match[1].toLowerCase() as SpotifyResourceType;
  const id = match[2];

  return {
    type,
    id,
    embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
    canonicalUrl: `https://open.spotify.com/${type}/${id}`,
  };
}

export function isSpotifyShortUrl(raw?: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return false;
  return SPOTIFY_SHORT_URL_REGEX.test(trimmed);
}

export function isImportableSpotifyUrl(raw?: string): boolean {
  return Boolean(parseSpotifyUrl(raw)) || isSpotifyShortUrl(raw);
}

export function getSpotifyImportKey(raw?: string): string {
  const target = parseSpotifyUrl(raw);
  if (target) return `${target.type}:${target.id}`;
  if (isSpotifyShortUrl(raw)) {
    return normalizeExternalUrl(raw).toLowerCase();
  }
  return '';
}

export function cleanSpotifyText(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value)
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .trim();
}

export function normalizeMatchKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();

  if (externalSignal?.aborted) {
    controller.abort();
    throw new DOMException('Aborted', 'AbortError');
  }

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

async function resolveShortSpotifyUrl(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<SpotifyTarget> {
  const fullShortUrl = normalizeExternalUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(
      `https://r.jina.ai/${fullShortUrl}`,
      { headers: { Accept: 'text/plain,text/markdown,*/*' } },
      12000,
      signal,
    );
    if (res.ok) {
      const text = await res.text();
      const target = parseSpotifyUrl(text);
      if (target) return target;
    }
  } catch (err) {
    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw new DOMException('Aborted', 'AbortError');
    }
  }

  throw new SpotifyFatalError(
    'Não foi possível abrir esse link curto do Spotify. Tente copiar o link completo (open.spotify.com/playlist/...).',
  );
}

interface RawEmbedTrack {
  title?: unknown;
  name?: unknown;
  subtitle?: unknown;
  entityType?: unknown;
  artists?: Array<{ name?: unknown } | null>;
}

interface RawEmbedEntity {
  name?: unknown;
  title?: unknown;
  subtitle?: unknown;
  artists?: Array<{ name?: unknown } | null>;
  trackList?: RawEmbedTrack[];
  tracks?: RawEmbedTrack[];
}

function buildTrackItem(titleRaw: unknown, artistRaw: unknown): SpotifyTrackItem | null {
  const title = cleanSpotifyText(titleRaw);
  if (!title) return null;
  const artist = cleanSpotifyText(artistRaw);
  return {
    title,
    artist,
    label: artist ? `${title} - ${artist}` : title,
  };
}

function extractTracksFromEmbedHtml(
  html: string,
  target: SpotifyTarget,
): SpotifyImportResult | null {
  const nextDataMatch = html.match(
    /<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  if (!nextDataMatch) return null;

  let json: {
    props?: {
      pageProps?: {
        state?: {
          data?: {
            entity?: RawEmbedEntity;
          };
        };
      };
    };
  };
  try {
    json = JSON.parse(nextDataMatch[1]);
  } catch {
    return null;
  }

  const stateData = json?.props?.pageProps?.state?.data;
  const entity = stateData?.entity;
  if (!entity) {
    throw new SpotifyFatalError(
      'Não foi possível ler essa playlist. Verifique se o link está correto e se ela está como Pública no Spotify.',
    );
  }

  const playlistName = cleanSpotifyText(entity.name || entity.title || '');
  const tracks: SpotifyTrackItem[] = [];

  if (target.type === 'track') {
    const artistNames = Array.isArray(entity.artists)
      ? entity.artists
          .map((a) => cleanSpotifyText(a?.name))
          .filter(Boolean)
          .join(', ')
      : '';
    const item = buildTrackItem(entity.name || entity.title, artistNames || entity.subtitle);
    if (item) tracks.push(item);
  } else {
    const rawList = Array.isArray(entity.trackList)
      ? entity.trackList
      : Array.isArray(entity.tracks)
        ? entity.tracks
        : [];

    for (const rawTrack of rawList) {
      if (!rawTrack || rawTrack.entityType === 'episode') continue;
      const artistFromArray = Array.isArray(rawTrack.artists)
        ? rawTrack.artists
            .map((a) => cleanSpotifyText(a?.name))
            .filter(Boolean)
            .join(', ')
        : '';
      const item = buildTrackItem(
        rawTrack.title ?? rawTrack.name,
        rawTrack.subtitle ?? artistFromArray,
      );
      if (item) tracks.push(item);
    }
  }

  if (tracks.length === 0) {
    throw new SpotifyFatalError(
      'Essa playlist do Spotify não tem músicas disponíveis para importar.',
    );
  }

  return {
    playlistName,
    type: target.type,
    tracks,
    maybeTruncatedAt100: target.type === 'playlist' && tracks.length >= 100,
  };
}

function extractTracksFromJinaMarkdown(
  markdown: string,
  target: SpotifyTarget,
): SpotifyImportResult | null {
  const titleMatch = markdown.match(/^Title:\s*(.+?)(?:\s*-\s*Spotify)?\s*$/m);
  const playlistName = titleMatch ? cleanSpotifyText(titleMatch[1]) : '';
  const lines = markdown.split(/\r?\n/);
  const tracks: SpotifyTrackItem[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const trackHeading = line.match(/^\d+\.\s+###\s+(.+)$/);
    if (!trackHeading) continue;

    const title = cleanSpotifyText(trackHeading[1]);
    if (!title) continue;

    let artist = '';
    let nonEmptyChecked = 0;
    for (let j = i + 1; j < lines.length && nonEmptyChecked < 3; j += 1) {
      const candidate = lines[j].trim();
      if (!candidate) continue;
      nonEmptyChecked += 1;
      const artistHeading = candidate.match(/^####\s+(.+)$/);
      if (artistHeading) {
        const normalizedArtist = artistHeading[1].replace(/\u00A0/g, ' ').trim();
        artist = cleanSpotifyText(normalizedArtist.replace(/^E\s+(?=\S)/, ''));
        break;
      }
    }

    const item = buildTrackItem(title, artist);
    if (item) tracks.push(item);
  }

  if (tracks.length === 0) return null;

  return {
    playlistName,
    type: target.type,
    tracks,
    maybeTruncatedAt100: target.type === 'playlist' && tracks.length >= 100,
  };
}

export async function fetchSpotifyTracks(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<SpotifyImportResult> {
  let target = parseSpotifyUrl(rawUrl);
  if (!target && isSpotifyShortUrl(rawUrl)) {
    target = await resolveShortSpotifyUrl(rawUrl, signal);
  }

  if (!target) {
    throw new Error(
      'Cole um link válido de playlist do Spotify (ex.: https://open.spotify.com/playlist/...).',
    );
  }

  // Tentativa 1 (Principal): HTML completo do embed contendo __NEXT_DATA__
  try {
    const htmlRes = await fetchWithTimeout(
      `https://r.jina.ai/${target.embedUrl}`,
      { headers: { 'X-Return-Format': 'html' } },
      15000,
      signal,
    );
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const parsed = extractTracksFromEmbedHtml(html, target);
      if (parsed) return parsed;
    }
  } catch (err) {
    if (err instanceof SpotifyFatalError) {
      throw new Error(err.message);
    }
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  // Tentativa 2 (Fallback): Markdown estruturado sem cabeçalhos customizados
  try {
    const mdRes = await fetchWithTimeout(
      `https://r.jina.ai/${target.embedUrl}`,
      {},
      15000,
      signal,
    );
    if (mdRes.ok) {
      const markdown = await mdRes.text();
      const parsed = extractTracksFromJinaMarkdown(markdown, target);
      if (parsed) return parsed;
    }
  } catch (err) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  throw new Error(
    'Não foi possível ler as músicas dessa playlist agora. Confirme se ela está como Pública no Spotify e tente novamente.',
  );
}

export function mergeImportedTracksIntoFuture({
  tracks,
  librarySongs,
  existingFutureSongIds,
  existingFutureSongsCustom,
}: {
  tracks: SpotifyTrackItem[];
  librarySongs: Song[];
  existingFutureSongIds: string[];
  existingFutureSongsCustom: string[];
}): MergeFutureTracksResult {
  const byTitleAndArtist = new Map<string, Song>();
  const byTitleOnly = new Map<string, Song>();
  const songById = new Map<string, Song>();

  for (const song of librarySongs) {
    songById.set(song.id, song);
    const titleKey = normalizeMatchKey(song.title);
    if (!titleKey) continue;
    const artistKey = normalizeMatchKey(song.artist);
    const pairKey = `${titleKey}::${artistKey}`;
    if (!byTitleAndArtist.has(pairKey)) {
      byTitleAndArtist.set(pairKey, song);
    }
    if (!artistKey && !byTitleOnly.has(titleKey)) {
      byTitleOnly.set(titleKey, song);
    }
  }

  const nextFutureSongIds = Array.from(new Set(existingFutureSongIds));
  const existingLibraryIdSet = new Set(nextFutureSongIds);
  const nextFutureSongsCustom = [...existingFutureSongsCustom];
  const seenLabels = new Set<string>();

  for (const customItem of existingFutureSongsCustom) {
    const key = normalizeMatchKey(customItem);
    if (key) seenLabels.add(key);
  }
  for (const id of nextFutureSongIds) {
    const song = songById.get(id);
    if (song) {
      const labelKey = normalizeMatchKey(formatSongLabel(song));
      if (labelKey) seenLabels.add(labelKey);
    }
  }

  let addedLibraryCount = 0;
  let addedCustomCount = 0;
  let skippedCount = 0;

  for (const track of tracks) {
    const labelKey = normalizeMatchKey(track.label);
    if (!labelKey || seenLabels.has(labelKey)) {
      skippedCount += 1;
      continue;
    }

    const titleKey = normalizeMatchKey(track.title);
    const artistKey = normalizeMatchKey(track.artist);
    const firstArtistRaw = track.artist.split(',')[0] || '';
    const firstArtistKey = normalizeMatchKey(firstArtistRaw);

    const matchedSong =
      byTitleAndArtist.get(`${titleKey}::${artistKey}`) ||
      (firstArtistKey && firstArtistKey !== artistKey
        ? byTitleAndArtist.get(`${titleKey}::${firstArtistKey}`)
        : undefined) ||
      byTitleOnly.get(titleKey);

    seenLabels.add(labelKey);

    if (matchedSong) {
      const matchedLabelKey = normalizeMatchKey(formatSongLabel(matchedSong));
      if (matchedLabelKey) seenLabels.add(matchedLabelKey);

      if (existingLibraryIdSet.has(matchedSong.id)) {
        skippedCount += 1;
        continue;
      }
      existingLibraryIdSet.add(matchedSong.id);
      nextFutureSongIds.push(matchedSong.id);
      addedLibraryCount += 1;
    } else {
      nextFutureSongsCustom.push(track.label);
      addedCustomCount += 1;
    }
  }

  return {
    nextFutureSongIds,
    nextFutureSongsCustom,
    addedLibraryCount,
    addedCustomCount,
    addedTotalCount: addedLibraryCount + addedCustomCount,
    skippedCount,
  };
}
