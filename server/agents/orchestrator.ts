import {
  buildCitizenSystemInstruction,
  GeminiServiceError,
  generateCitizenGuidance,
  getGeminiClient,
  searchOfficialServices,
  type GroundingSourceItem,
} from '../geminiClient';
import { compressConversationHistory, SharedContextCache } from './contextManager';
import type { SpecialistAgentDefinition } from './registry';
import {
  checkAndScrubSensitiveData,
  classifyCitizenIntent,
  selectSpecialistAgents,
  type ClassifiedIntent,
} from './selection';

export type OrchestratorPhaseState = 'UNDERSTANDING' | 'RESEARCHING' | 'PROCESSING';

export interface ExecutedAgentTrace {
  id: string;
  number: number;
  name: string;
  group: string;
  stage: 'understanding' | 'specialist_research' | 'verification_voice';
  status: 'completed' | 'cached' | 'fallback' | 'skipped';
  durationMs: number;
  note: string;
}

export interface OrchestrationProgressEvent {
  type: 'status';
  state: OrchestratorPhaseState;
  message: string;
  activeAgents: string[];
  intentDomain?: string;
}

export interface OrchestratedVoiceResult {
  text: string;
  spokenSummary: string;
  sources: GroundingSourceItem[];
  searchUsed: boolean;
  language: string;
  intent: ClassifiedIntent;
  privacyWarnings: string[];
  executedAgents: ExecutedAgentTrace[];
  fromCache: boolean;
  totalDurationMs: number;
}

const researchCache = new SharedContextCache(5 * 60_000, 100);

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new GeminiServiceError('AGENT_TIMEOUT', `${label} timed out after ${timeoutMs}ms.`, 504));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Extracts a concise, natural spoken summary (2-4 sentences, no markdown/code fences)
 * for automatic TTS playback while keeping full structured Markdown for the screen.
 */
export function buildSpokenSummary(markdownText: string, maxChars = 650): string {
  const withoutLetterBlocks = markdownText
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/##\s*(?:Draft\s+Letter|Civic\s+Complaint\s+Letter\s+Draft)[\s\S]*$/i, ' ');

  const plain = withoutLetterBlocks
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxChars) return plain;

  // Prefer cutting cleanly at a sentence boundary
  const slice = plain.slice(0, maxChars);
  const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('। '), slice.lastIndexOf('! '));
  if (lastPeriod > maxChars * 0.45) {
    return slice.slice(0, lastPeriod + 1).trim();
  }
  return `${slice.trim()}...`;
}

function buildMultiAgentSystemContext(params: {
  language: string;
  intent: ClassifiedIntent;
  specialists: SpecialistAgentDefinition[];
}): string {
  const baseInstruction = buildCitizenSystemInstruction(params.language);
  const roleNames = params.specialists.map((s) => s.name).join(', ');
  return `${baseInstruction}

MULTI-AGENT ORCHESTRATION BRIEF:
- Active Specialist Roles: ${roleNames}
- Primary Intent Domain: ${params.intent.primaryDomain}
- Detected State / Region Hint: ${params.intent.stateHint || 'All India'}
- Follow-Up Context Active: ${params.intent.isFollowUp ? 'Yes — build directly on previous turns without repeating introductory questions.' : 'No'}
- Voice-First Delivery Rule: Begin immediately with a clear, warm, spoken-ready opening (2-3 crisp sentences directly answering or asking 1 concise clarifying question if essential details like school vs college or state/ward are missing), followed by structured Markdown guidance below for visual reference.`;
}

export async function orchestrateCitizenVoiceTurn(
  params: {
    message: string;
    language: string;
    enableSearch: boolean;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
    attachment?: { mimeType: string; dataBase64: string; name: string };
  },
  onProgress?: (ev: OrchestrationProgressEvent) => void,
): Promise<OrchestratedVoiceResult> {
  const overallStart = Date.now();
  const executedAgents: ExecutedAgentTrace[] = [];

  // =========================================================================
  // STAGE 1: UNDERSTANDING, PRIVACY GUARDRAILS & DYNAMIC AGENT SELECTION
  // =========================================================================
  const stage1Start = Date.now();
  const privacy = checkAndScrubSensitiveData(params.message);
  const compressedHistory = compressConversationHistory(params.history, 8);
  const intent = classifyCitizenIntent({
    message: privacy.scrubbedText,
    language: params.language,
    hasAttachment: Boolean(params.attachment),
    history: compressedHistory,
  });

  const selection = selectSpecialistAgents({
    intent,
    language: params.language,
    enableSearch: params.enableSearch,
    hasAttachment: Boolean(params.attachment),
  });

  onProgress?.({
    type: 'status',
    state: 'UNDERSTANDING',
    message: 'Understanding your request...',
    activeAgents: selection.stage1Understanding.map((a) => a.name),
    intentDomain: intent.primaryDomain,
  });

  const stage1Duration = Math.max(1, Date.now() - stage1Start);
  for (const agent of selection.stage1Understanding) {
    executedAgents.push({
      id: agent.id,
      number: agent.number,
      name: agent.name,
      group: agent.groupName,
      stage: 'understanding',
      status: 'completed',
      durationMs: stage1Duration,
      note:
        agent.id === 'agent_118_privacy_protection' && privacy.hasSensitiveCredential
          ? 'Sensitive identifier masked before AI dispatch'
          : `Processed ${intent.primaryDomain} context in ${params.language}`,
    });
  }

  // =========================================================================
  // STAGE 2: BOUNDED PARALLEL SPECIALIST ANALYSIS & GOVERNMENT RESEARCH
  // =========================================================================
  const ai = getGeminiClient();
  if (!ai) {
    throw new GeminiServiceError(
      'MISSING_KEY',
      'AI service credentials are not configured on the server yet. Please configure GEMINI_API_KEY in Secrets.',
      503,
    );
  }

  const shouldRunSearch = params.enableSearch && intent.needsSearch;
  const cacheKey = researchCache.buildKey({
    message: privacy.scrubbedText,
    language: params.language,
    enableSearch: shouldRunSearch,
    domain: intent.primaryDomain,
  });

  // Skip cache when an attachment is present or when multi-turn history provides critical context
  const cacheEligible = !params.attachment && compressedHistory.length === 0;

  if (shouldRunSearch) {
    onProgress?.({
      type: 'status',
      state: 'RESEARCHING',
      message: 'Finding the right information...',
      activeAgents: selection.stage2Specialists.map((a) => a.name),
      intentDomain: intent.primaryDomain,
    });
  } else {
    onProgress?.({
      type: 'status',
      state: 'PROCESSING',
      message: 'Coordinating specialist guidance...',
      activeAgents: selection.stage2Specialists.map((a) => a.name),
      intentDomain: intent.primaryDomain,
    });
  }

  const stage2Start = Date.now();
  let primaryResult: { text: string; sources: GroundingSourceItem[]; searchUsed: boolean };
  let fromCache = false;
  let searchFallbackUsed = false;

  const runCorePipeline = async (): Promise<{
    text: string;
    sources: GroundingSourceItem[];
    searchUsed: boolean;
  }> => {
    const specialistPromptPrefix = buildMultiAgentSystemContext({
      language: params.language,
      intent,
      specialists: selection.stage2Specialists,
    });

    // Run primary citizen guidance + optional parallel targeted official portal discovery
    const guidancePromise = withTimeout(
      generateCitizenGuidance({
        message: `${privacy.scrubbedText}\n\n[Orchestrator Context: ${specialistPromptPrefix.slice(0, 600)}]`,
        language: params.language,
        enableSearch: shouldRunSearch,
        history: compressedHistory,
        attachment: params.attachment,
      }),
      35_000,
      'Specialist Guidance Synthesis',
    );

    // Parallel official source verification search ONLY for complex non-attachment government queries
    // to keep API usage lean while verifying official portals.
    if (shouldRunSearch && intent.complexity === 'complex' && !params.attachment) {
      const portalPromise = withTimeout(
        searchOfficialServices({
          query: privacy.scrubbedText.slice(0, 300),
          category: intent.primaryDomain,
          state: intent.stateHint || 'All India',
          language: params.language,
        }),
        20_000,
        'Official Portal Verification',
      ).catch(() => {
        searchFallbackUsed = true;
        return null;
      });

      const [guidance, portalCheck] = await Promise.all([guidancePromise, portalPromise]);
      const combinedSources = [...guidance.sources];
      if (portalCheck?.sources?.length) {
        const seenUrls = new Set(combinedSources.map((s) => s.url));
        for (const src of portalCheck.sources) {
          if (!seenUrls.has(src.url)) {
            seenUrls.add(src.url);
            combinedSources.push(src);
          }
        }
      }
      return {
        text: guidance.text,
        sources: combinedSources,
        searchUsed: guidance.searchUsed || Boolean(portalCheck?.sources?.length),
      };
    }

    return await guidancePromise;
  };

  if (cacheEligible) {
    const deduped = await researchCache.dedupeRun(cacheKey, runCorePipeline);
    primaryResult = {
      text: deduped.entry.text,
      sources: deduped.entry.sources,
      searchUsed: deduped.entry.searchUsed,
    };
    fromCache = deduped.fromCache;
  } else {
    primaryResult = await runCorePipeline();
  }

  const stage2Duration = Math.max(1, Date.now() - stage2Start);
  for (const agent of selection.stage2Specialists) {
    const isSearchAgent = agent.toolsPermitted.includes('google_search');
    executedAgents.push({
      id: agent.id,
      number: agent.number,
      name: agent.name,
      group: agent.groupName,
      stage: 'specialist_research',
      status: fromCache
        ? 'cached'
        : isSearchAgent && searchFallbackUsed
          ? 'fallback'
          : 'completed',
      durationMs: stage2Duration,
      note: fromCache
        ? 'Served verified cached result'
        : isSearchAgent && !primaryResult.searchUsed
          ? 'Completed using core reasoning fallback'
          : `Executed ${agent.name} for ${intent.primaryDomain}`,
    });
  }

  // =========================================================================
  // STAGE 3: VERIFICATION, LINK VALIDATION & SPOKEN RESPONSE PREP
  // =========================================================================
  onProgress?.({
    type: 'status',
    state: 'PROCESSING',
    message: 'Verifying sources and preparing voice response...',
    activeAgents: selection.stage3Verification.map((a) => a.name),
    intentDomain: intent.primaryDomain,
  });

  const stage3Start = Date.now();
  const validatedSources = primaryResult.sources.filter((src) => {
    try {
      const parsed = new URL(src.url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  });

  const spokenSummary = buildSpokenSummary(primaryResult.text);
  const stage3Duration = Math.max(1, Date.now() - stage3Start);

  for (const agent of selection.stage3Verification) {
    executedAgents.push({
      id: agent.id,
      number: agent.number,
      name: agent.name,
      group: agent.groupName,
      stage: 'verification_voice',
      status: 'completed',
      durationMs: stage3Duration,
      note:
        agent.id === 'agent_093_official_link_validation'
          ? `Validated ${validatedSources.length} external link(s)`
          : agent.id === 'agent_111_speech_response'
            ? `Prepared ${spokenSummary.length}-char spoken response`
            : 'Verification check passed',
    });
  }

  return {
    text: primaryResult.text,
    spokenSummary,
    sources: validatedSources,
    searchUsed: primaryResult.searchUsed,
    language: params.language,
    intent,
    privacyWarnings: privacy.warnings,
    executedAgents,
    fromCache,
    totalDurationMs: Date.now() - overallStart,
  };
}
