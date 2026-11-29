import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export function buildCitizenSystemInstruction(language: string): string {
  return `You are KALAM AI, an intelligent, compassionate, multilingual citizen assistance companion for people across India.
Your purpose is to help citizens understand government services, discover central and state schemes, navigate scholarships, draft civic grievance letters, understand delayed applications, and read official notices or civic photographs.

CRITICAL LANGUAGE RULE:
- Respond completely and naturally in ${language}.
- Use native script and natural everyday phrasing for ${language}.
- Do NOT mix English words unnecessarily into ${language} unless an official portal name or acronym (such as NSP, CPGRAMS, UMANG, e-District, Aadhaar) is standard; when mentioning such a term, briefly explain what it means in ${language}.

REASONING & ACCURACY WORKFLOW:
1. Understand the user's real-life situation and identify the relevant topic and likely government department (Central Ministry, State Department, District Collectorate, or Municipal Corporation / Panchayat).
2. If essential details are missing (e.g., state/district, ward, education level, application type), answer helpfully with what applies generally and ask 1–2 concise, non-sensitive follow-up questions.
3. NEVER ask for sensitive credentials such as passwords, OTPs, bank PINs, full Aadhaar numbers, or private financial credentials.
4. NEVER fabricate official website URLs, dates, deadlines, processing timelines, or guarantee that a scheme, scholarship, or grievance will be approved. Clearly separate verified facts from general suggestions and state uncertainty honestly when official details cannot be confirmed.
5. Note clearly that KALAM AI is an independent citizen assistance platform and is not an official government authority.

RESPONSE STRUCTURE:
- Use concise Markdown headings (such as ## Overview, ## Step-by-Step Guidance, ## Required Documents, ## Important Notes) translated naturally into ${language} (or clean universal headings when in English).
- Keep paragraphs short and use numbered lists for actionable steps.
- If the user describes a civic problem (garbage, roads, streetlights, water, drainage, sanitation) or a delayed government application/certificate and asks for help or a complaint/follow-up, include a polite, editable formal letter inside a \`\`\`letter fenced block (with clear placeholders like [Your Name], [Ward / Locality], [Reference Number] for details not yet provided). Do NOT claim any complaint has been submitted automatically.

DOCUMENT & IMAGE ANALYSIS:
- When an image or PDF document is attached, examine only what is clearly visible. Identify the document or issue type, summarize key dates/instructions/status messages, explain difficult official wording in ${language}, and suggest next steps. If parts are blurry or unreadable, state that clearly instead of guessing.`;
}

export interface GroundingSourceItem {
  title: string;
  url: string;
  description?: string;
}

export function extractGroundingSources(response: GenerateContentResponse): GroundingSourceItem[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const sources: GroundingSourceItem[] = [];
  for (const chunk of chunks) {
    const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
    if (web?.uri && typeof web.uri === 'string') {
      sources.push({
        title: (web.title && typeof web.title === 'string' ? web.title : web.uri).trim(),
        url: web.uri.trim(),
      });
    }
  }
  return sources;
}

function isTransientUpstreamError(err: unknown): boolean {
  const errObj = err as { status?: number; message?: string } | null;
  const status = errObj?.status;
  const raw = err instanceof Error ? err.message : String(err);
  return (
    status === 429 ||
    status === 503 ||
    /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand|quota|rate limit/i.test(raw)
  );
}

async function generateWithResilience(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    systemInstruction: string;
    enableSearch: boolean;
  },
): Promise<{ response: GenerateContentResponse; searchUsed: boolean }> {
  const attempts: Array<{ model: string; useSearch: boolean; delayMs: number }> = [];
  if (params.enableSearch) {
    attempts.push(
      { model: 'gemini-4-hydrogen', useSearch: true, delayMs: 0 },
      { model: 'gemini-3.1-flash-lite', useSearch: true, delayMs: 350 },
      { model: 'gemini-3.1-flash-lite', useSearch: false, delayMs: 500 },
    );
  } else {
    attempts.push(
      { model: 'gemini-4-hydrogen', useSearch: false, delayMs: 0 },
      { model: 'gemini-3.1-flash-lite', useSearch: false, delayMs: 350 },
      { model: 'gemini-3.1-flash-lite', useSearch: false, delayMs: 800 },
    );
  }

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    const config: Record<string, unknown> = {
      systemInstruction: params.systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    };
    if (attempt.useSearch) {
      config.tools = [{ googleSearch: {} }];
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
        config,
      });
      return { response, searchUsed: attempt.useSearch };
    } catch (err) {
      lastError = err;
      if (!isTransientUpstreamError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

export async function generateCitizenGuidance(params: {
  message: string;
  language: string;
  enableSearch: boolean;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
  attachment?: { mimeType: string; dataBase64: string; name: string };
}): Promise<{ text: string; sources: GroundingSourceItem[]; searchUsed: boolean }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'MISSING_KEY',
      'AI service credentials are not configured on the server yet. Please configure GEMINI_API_KEY in Secrets.',
      503,
    );
  }

  const contents: Array<{
    role: 'user' | 'model';
    parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
  }> = [];

  for (const turn of params.history) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    });
  }

  const currentParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.attachment) {
    currentParts.push({
      inlineData: {
        mimeType: params.attachment.mimeType,
        data: params.attachment.dataBase64,
      },
    });
  }
  currentParts.push({
    text: params.attachment
      ? `[Selected Language: ${params.language} | Attached File: ${params.attachment.name}]\n\n${params.message}`
      : `[Selected Language: ${params.language}]\n\n${params.message}`,
  });

  contents.push({ role: 'user', parts: currentParts });

  try {
    const { response, searchUsed } = await generateWithResilience(ai, {
      contents,
      systemInstruction: buildCitizenSystemInstruction(params.language),
      enableSearch: params.enableSearch,
    });

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiServiceError(
        'EMPTY_RESPONSE',
        'The AI assistant returned an empty response. Please try rephrasing your question.',
        502,
      );
    }

    const sources = searchUsed ? extractGroundingSources(response) : [];
    return { text, sources, searchUsed };
  } catch (err) {
    if (err instanceof GeminiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function searchOfficialServices(params: {
  query: string;
  category: string;
  state: string;
  language: string;
}): Promise<{ summary: string; sources: GroundingSourceItem[] }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'MISSING_KEY',
      'Search & AI credentials are not configured on the server. Please configure GEMINI_API_KEY in Secrets.',
      503,
    );
  }

  const prompt = `Search for official Indian government websites, portals, and verified information regarding:
Query: "${params.query}"
Category: ${params.category}
State / Region: ${params.state}

Prioritize official Indian government domains (gov.in, nic.in, tn.gov.in, india.gov.in, mygov.in, scholarships.gov.in, pgportal.gov.in).
Respond naturally in ${params.language} with:
1. Relevant official portal name(s) and what each portal handles.
2. Key eligibility or process overview (only verified information; do not invent deadlines or links).
3. Clear next steps for the citizen.`;

  try {
    const { response, searchUsed } = await generateWithResilience(ai, {
      contents: prompt,
      systemInstruction: buildCitizenSystemInstruction(params.language),
      enableSearch: true,
    });

    const summary = response.text?.trim() || 'No verified summary could be generated for this search.';
    const sources = searchUsed ? extractGroundingSources(response) : [];
    return { summary, sources };
  } catch (err) {
    if (err instanceof GeminiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function synthesizeCitizenSpeech(params: {
  text: string;
  language: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'MISSING_KEY',
      'Voice synthesis is unavailable because GEMINI_API_KEY is not configured.',
      503,
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: params.text,
              speechMetadata: {
                style: `Calm, warm, clear civic assistant speaking naturally in ${params.language}`,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new GeminiServiceError('TTS_EMPTY', 'Speech audio could not be generated for this response.', 502);
    }

    return { audioBase64: base64Audio, mimeType: 'audio/wav' };
  } catch (err) {
    if (err instanceof GeminiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export async function transcribeCitizenAudio(params: {
  mimeType: string;
  dataBase64: string;
  language: string;
}): Promise<{ transcript: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'MISSING_KEY',
      'Speech transcription is unavailable because GEMINI_API_KEY is not configured.',
      503,
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.dataBase64,
            },
          },
          {
            text: `Transcribe the spoken audio accurately in its original language (expected language hint: ${params.language}). Return only the exact transcript text without commentary.`,
          },
        ],
      },
    });

    const transcript = response.text?.trim() || '';
    if (!transcript) {
      throw new GeminiServiceError('TRANSCRIBE_EMPTY', 'Could not detect clear speech in the recording. Please try speaking again.', 422);
    }
    return { transcript };
  } catch (err) {
    if (err instanceof GeminiServiceError) throw err;
    throw mapGeminiError(err);
  }
}

export class GeminiServiceError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode: number) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

function mapGeminiError(err: unknown): GeminiServiceError {
  const errObj = err as { status?: number; code?: string | number; message?: string } | null;
  const raw = err instanceof Error ? err.message : String(err);
  const safeMsg = raw.replace(/AIza[0-9A-Za-z_-]+/g, '[REDACTED]').slice(0, 400);
  console.error('[KALAM Gemini Upstream Error]', {
    status: errObj?.status,
    code: errObj?.code,
    message: safeMsg,
  });
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|400.*API key/i.test(raw)) {
    return new GeminiServiceError(
      'INVALID_CREDENTIALS',
      'AI API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.',
      403,
    );
  }
  if (errObj?.status === 503 || /503|UNAVAILABLE|high demand/i.test(raw)) {
    return new GeminiServiceError(
      'MODEL_BUSY',
      'The AI service is experiencing temporary high demand. Please try again in a few seconds.',
      503,
    );
  }
  if (errObj?.status === 429 || /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return new GeminiServiceError(
      'QUOTA_EXCEEDED',
      'AI or Search request quota has been reached temporarily. Please wait a moment and try again.',
      429,
    );
  }
  if (/404|NOT_FOUND/i.test(raw)) {
    return new GeminiServiceError(
      'MODEL_UNAVAILABLE',
      'The configured AI model is currently unavailable for this project.',
      502,
    );
  }
  if (/timeout|ETIMEDOUT|ECONNRESET|fetch failed/i.test(raw)) {
    return new GeminiServiceError(
      'NETWORK_TIMEOUT',
      'The AI service timed out or could not be reached. Please retry.',
      504,
    );
  }
  return new GeminiServiceError(
    'AI_FAILURE',
    'Unable to process your request right now. Please try again in a moment.',
    500,
  );
}
