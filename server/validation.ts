export const SUPPORTED_LANGUAGE_SET = new Set([
  'English',
  'Tamil',
  'Hindi',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Odia',
  'Urdu',
]);

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
]);

export interface HistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ValidatedChatPayload {
  message: string;
  language: string;
  enableSearch: boolean;
  history: HistoryTurn[];
  attachment?: {
    mimeType: string;
    dataBase64: string;
    name: string;
  };
}

export function validateChatPayload(body: unknown): { ok: true; data: ValidatedChatPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const obj = body as Record<string, unknown>;
  const rawMessage = typeof obj.message === 'string' ? obj.message.trim() : '';
  const hasAttachment = obj.attachment !== undefined && obj.attachment !== null;

  if (!rawMessage && !hasAttachment) {
    return { ok: false, error: 'Please provide a question or attach an image/document.' };
  }
  if (rawMessage.length > 4000) {
    return { ok: false, error: 'Message exceeds the 4,000-character limit.' };
  }

  const language = typeof obj.language === 'string' && SUPPORTED_LANGUAGE_SET.has(obj.language)
    ? obj.language
    : 'English';

  const enableSearch = obj.enableSearch !== false;

  const history: HistoryTurn[] = [];
  if (Array.isArray(obj.history)) {
    const recent = obj.history.slice(-12);
    for (const item of recent) {
      if (!item || typeof item !== 'object') continue;
      const turn = item as Record<string, unknown>;
      const role = turn.role === 'assistant' ? 'assistant' : turn.role === 'user' ? 'user' : null;
      const text = typeof turn.text === 'string' ? turn.text.trim().slice(0, 4000) : '';
      if (role && text) {
        history.push({ role, text });
      }
    }
  }

  let attachment: ValidatedChatPayload['attachment'];
  if (hasAttachment) {
    if (typeof obj.attachment !== 'object') {
      return { ok: false, error: 'Invalid attachment payload.' };
    }
    const att = obj.attachment as Record<string, unknown>;
    const mimeType = typeof att.mimeType === 'string' ? att.mimeType.trim() : '';
    const dataBase64 = typeof att.dataBase64 === 'string' ? att.dataBase64.trim() : '';
    const name = typeof att.name === 'string' ? att.name.trim().slice(0, 120) : 'document';

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return { ok: false, error: 'Unsupported attachment type. Use PNG, JPG, WebP, or PDF.' };
    }
    // ~5 MB binary is ~6.8 MB base64
    if (!dataBase64 || dataBase64.length > 7_200_000) {
      return { ok: false, error: 'Attachment exceeds the 5 MB maximum size.' };
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(dataBase64)) {
      return { ok: false, error: 'Attachment data is malformed.' };
    }
    attachment = { mimeType, dataBase64, name };
  }

  return {
    ok: true,
    data: {
      message: rawMessage || 'Please analyze this uploaded document or image and guide me on next steps.',
      language,
      enableSearch,
      history,
      attachment,
    },
  };
}

export function validateTtsPayload(body: unknown): { ok: true; text: string; language: string } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid TTS request.' };
  }
  const obj = body as Record<string, unknown>;
  const text = typeof obj.text === 'string' ? obj.text.trim() : '';
  if (!text) {
    return { ok: false, error: 'Text is required for speech synthesis.' };
  }
  if (text.length > 2500) {
    return { ok: false, error: 'Text exceeds 2,500 characters for a single speech synthesis request.' };
  }
  const language = typeof obj.language === 'string' && SUPPORTED_LANGUAGE_SET.has(obj.language)
    ? obj.language
    : 'English';
  return { ok: true, text, language };
}

export function validateTranscribePayload(body: unknown): { ok: true; mimeType: string; dataBase64: string; language: string } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid transcription request.' };
  }
  const obj = body as Record<string, unknown>;
  const mimeTypeRaw = typeof obj.mimeType === 'string' ? obj.mimeType.split(';')[0].trim().toLowerCase() : '';
  const dataBase64 = typeof obj.dataBase64 === 'string' ? obj.dataBase64.trim() : '';
  const language = typeof obj.language === 'string' && SUPPORTED_LANGUAGE_SET.has(obj.language)
    ? obj.language
    : 'English';

  if (!ALLOWED_AUDIO_MIME_TYPES.has(mimeTypeRaw)) {
    return { ok: false, error: 'Unsupported audio format for transcription.' };
  }
  if (!dataBase64 || dataBase64.length > 5_600_000) {
    return { ok: false, error: 'Audio recording exceeds size limits.' };
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(dataBase64)) {
    return { ok: false, error: 'Malformed audio payload.' };
  }

  return { ok: true, mimeType: mimeTypeRaw, dataBase64, language };
}

export function validateServiceSearchPayload(body: unknown): { ok: true; query: string; category: string; state: string; language: string } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid search request.' };
  }
  const obj = body as Record<string, unknown>;
  const query = typeof obj.query === 'string' ? obj.query.trim() : '';
  if (!query || query.length < 2) {
    return { ok: false, error: 'Please enter at least 2 characters to search official services.' };
  }
  if (query.length > 400) {
    return { ok: false, error: 'Search query is too long.' };
  }
  const category = typeof obj.category === 'string' ? obj.category.trim().slice(0, 60) : 'All';
  const state = typeof obj.state === 'string' ? obj.state.trim().slice(0, 60) : 'All India';
  const language = typeof obj.language === 'string' && SUPPORTED_LANGUAGE_SET.has(obj.language)
    ? obj.language
    : 'English';
  return { ok: true, query, category, state, language };
}

export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  private readonly maxHits: number;
  private readonly windowMs: number;

  constructor(maxHits: number, windowMs: number) {
    this.maxHits = maxHits;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const cutoff = now - this.windowMs;
    const prev = this.hits.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxHits) {
      this.hits.set(key, recent);
      const retryAfterMs = Math.max(1000, recent[0] + this.windowMs - now);
      return { allowed: false, retryAfterMs };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterMs: 0 };
  }
}
