export interface OfficialSource {
  title: string;
  url: string;
  domain: string;
  description: string;
  relevance: string;
  isVerifiedGov: boolean;
  tier: 'central' | 'state' | 'public';
}

export interface ParsedAssistantResponse {
  markdownBody: string;
  draftLetter: string | null;
  sources: OfficialSource[];
}

const PRIVATE_IP_PATTERN = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[::1\])/i;

export function sanitizeExternalUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || PRIVATE_IP_PATTERN.test(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

export function classifyGovDomain(domain: string): { isVerifiedGov: boolean; tier: 'central' | 'state' | 'public' } {
  const clean = domain.toLowerCase();
  const isGov =
    clean.endsWith('.gov.in') ||
    clean === 'gov.in' ||
    clean.endsWith('.nic.in') ||
    clean === 'nic.in' ||
    clean.endsWith('.ac.in');

  if (!isGov) {
    return { isVerifiedGov: false, tier: 'public' };
  }

  // Heuristic for state-specific subdomains like tn.gov.in, maharashtra.gov.in, kerala.gov.in
  const parts = clean.split('.');
  const isStateCode =
    clean.endsWith('.gov.in') &&
    parts.length >= 3 &&
    parts[parts.length - 3].length >= 2 &&
    !['india', 'mygov', 'scholarships', 'pgportal', 'digitalindia', 'services', 'uidai', 'umang'].includes(
      parts[parts.length - 3],
    );

  return {
    isVerifiedGov: true,
    tier: isStateCode ? 'state' : 'central',
  };
}

export function normalizeOfficialSources(
  rawSources: Array<{ title?: string; url?: string; description?: string; relevance?: string }>,
): OfficialSource[] {
  const seen = new Set<string>();
  const results: OfficialSource[] = [];

  for (const item of rawSources) {
    if (!item?.url) continue;
    const safeUrl = sanitizeExternalUrl(item.url);
    if (!safeUrl || seen.has(safeUrl)) continue;
    seen.add(safeUrl);

    const domain = extractDomain(safeUrl);
    if (!domain) continue;

    const classification = classifyGovDomain(domain);
    results.push({
      title: (item.title || domain).trim().slice(0, 140),
      url: safeUrl,
      domain,
      description:
        (item.description || '').trim().slice(0, 260) ||
        (classification.isVerifiedGov
          ? 'Official Indian government portal retrieved via verified search.'
          : 'Public reference source retrieved via live web search.'),
      relevance:
        (item.relevance || '').trim().slice(0, 180) ||
        (classification.isVerifiedGov
          ? 'Verify current guidelines, forms, and deadlines directly on this official portal.'
          : 'Supporting reference page; confirm details on an official .gov.in or .nic.in portal.'),
      isVerifiedGov: classification.isVerifiedGov,
      tier: classification.tier,
    });
  }

  // Sort verified .gov.in / .nic.in portals first
  results.sort((a, b) => Number(b.isVerifiedGov) - Number(a.isVerifiedGov));
  return results.slice(0, 8);
}

/**
 * Extracts an optional draft letter section from AI output so citizens can review, edit, and copy it.
 */
export function parseAssistantResponse(
  rawText: string,
  groundingSources: Array<{ title?: string; url?: string; description?: string; relevance?: string }> = [],
): ParsedAssistantResponse {
  const normalized = (rawText || '').trim();
  const sources = normalizeOfficialSources(groundingSources);

  // 1. Explicit ```letter or ```draft block
  const explicitFenceRegex = /```(?:letter|draft)\s*\n([\s\S]*?)```/i;
  const explicitMatch = normalized.match(explicitFenceRegex);

  if (explicitMatch && explicitMatch[1]?.trim()) {
    const draftLetter = explicitMatch[1].trim();
    const markdownBody = normalized.replace(explicitFenceRegex, '').replace(/\n{3,}/g, '\n\n').trim();
    return { markdownBody, draftLetter, sources };
  }

  // 2. Generic ```text / ```plain / unlabeled fenced block that clearly contains a formal letter
  const genericFenceRegex = /```(?:text|plain|markdown)?\s*\n([\s\S]*?)```/gi;
  let genericMatch: RegExpExecArray | null;
  while ((genericMatch = genericFenceRegex.exec(normalized)) !== null) {
    const candidate = genericMatch[1]?.trim() || '';
    const looksLikeLetter =
      candidate.length > 40 &&
      /(^|\n)\s*(?:To,|From,|Subject:|Respected|Dear|Sincerely,|Yours\s+(?:faithfully|sincerely|truly))/i.test(
        candidate,
      );
    if (looksLikeLetter) {
      const markdownBody = normalized
        .replace(genericMatch[0], '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      return { markdownBody, draftLetter: candidate, sources };
    }
  }

  // 3. Fallback heading "## Draft Letter" / "## Civic Complaint Letter Draft"
  const headingRegex = /\n##\s+(?:Draft\s+(?:Complaint|Follow-?Up)?\s*Letter|Sample\s+Complaint\s+Letter|Complaint\s+Draft|Civic\s+Complaint\s+Letter\s+Draft)\s*\n([\s\S]*?)(?=\n##\s+|$)/i;
  const headingMatch = normalized.match(headingRegex);

  if (headingMatch && headingMatch[1]?.trim()) {
    const draftLetter = headingMatch[1].trim();
    const markdownBody = normalized.replace(headingRegex, '').replace(/\n{3,}/g, '\n\n').trim();
    return { markdownBody, draftLetter, sources };
  }

  return {
    markdownBody: normalized,
    draftLetter: null,
    sources,
  };
}
