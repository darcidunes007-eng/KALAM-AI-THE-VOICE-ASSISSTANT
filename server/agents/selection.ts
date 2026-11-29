import { AGENT_BY_ID, type SpecialistAgentDefinition } from './registry';

export type CitizenIntentDomain =
  | 'scholarship'
  | 'civic_complaint'
  | 'certificate_delay'
  | 'welfare_scheme'
  | 'document_analysis'
  | 'general_guidance';

export interface ClassifiedIntent {
  primaryDomain: CitizenIntentDomain;
  secondaryDomains: string[];
  stateHint: string | null;
  needsSearch: boolean;
  needsLetterDraft: boolean;
  needsClarificationCheck: boolean;
  isFollowUp: boolean;
  complexity: 'simple' | 'standard' | 'complex';
}

export interface PrivacyCheckResult {
  hasSensitiveCredential: boolean;
  warnings: string[];
  scrubbedText: string;
}

const LANGUAGE_AGENT_MAP: Record<string, string> = {
  Tamil: 'agent_098_tamil_language',
  Hindi: 'agent_099_hindi_language',
  Telugu: 'agent_100_telugu_language',
  Malayalam: 'agent_101_malayalam_language',
  Kannada: 'agent_102_kannada_language',
  Bengali: 'agent_103_bengali_language',
  Marathi: 'agent_104_marathi_language',
  Gujarati: 'agent_105_gujarati_language',
  Punjabi: 'agent_106_punjabi_language',
  Odia: 'agent_107_odia_language',
  Urdu: 'agent_108_urdu_language',
};

export function checkAndScrubSensitiveData(text: string): PrivacyCheckResult {
  const warnings: string[] = [];
  let scrubbed = text;

  // Detect 12-digit Aadhaar-like numbers (spaced or unspaced)
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(scrubbed)) {
    scrubbed = scrubbed.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]');
    warnings.push('Do not share full 12-digit Aadhaar numbers. Your number was masked automatically.');
  }

  // Detect explicit OTP / PIN / Password / CVV disclosures
  if (/\b(?:otp|pin|password|passcode|cvv)\s*(?:is|:|=)?\s*[a-zA-Z0-9@#\$!]{3,16}\b/i.test(scrubbed)) {
    scrubbed = scrubbed.replace(
      /\b(otp|pin|password|passcode|cvv)\s*(?:is|:|=)?\s*[a-zA-Z0-9@#\$!]{3,16}\b/gi,
      '$1 [REDACTED]',
    );
    warnings.push('Never share passwords, OTPs, or banking PINs. Sensitive values were masked.');
  }

  return {
    hasSensitiveCredential: warnings.length > 0,
    warnings,
    scrubbedText: scrubbed,
  };
}

export function classifyCitizenIntent(params: {
  message: string;
  language: string;
  hasAttachment: boolean;
  history: Array<{ role: 'user' | 'assistant'; text: string }>;
}): ClassifiedIntent {
  const text = params.message.toLowerCase();
  const recentCombined = `${params.history.slice(-4).map((h) => h.text).join(' ')} ${text}`.toLowerCase();

  const isFollowUp =
    params.history.length >= 2 &&
    (text.split(/\s+/).length <= 8 ||
      /^(college|school|b\.?tech|engineering|yes|no|chennai|madurai|tamil nadu|two months|pending)/i.test(text.trim()));

  const scholarshipMatch =
    /scholarship|nsp|fellowship|tuition|student|college|b\.?tech|school|merit|கல்வி|உதவித்தொகை|छात्रवृत्ति|స్కాలర్|സ്കോളർ|ವಿದ್ಯಾರ್ಥಿ|বৃত্তি|शिष्यवृत्ती|શિષ્યવૃત્તિ|ਸਕਾਲਰਸ਼ਿਪ|ଛାତ୍ରବୃତ୍ତି|اسکالرشپ/i.test(
      isFollowUp ? recentCombined : text,
    );

  const civicMatch =
    /garbage|trash|waste|sanitation|drainage|sewage|water supply|pothole|road|streetlight|street light|municipal|ward|panchayat|complaint|grievance|cpgrams|குப்பை|தெருவிளக்கு|புகார்|कचरा|शिकायत|चेత్త|മാലിന്യ|ಕಸ|আবর্জনা|कचरा|કચરો|ਕੂੜੇ|ଆବର୍ଜନା|کوڑا/i.test(
      isFollowUp ? recentCombined : text,
    );

  const delayOrCertificateMatch =
    /delay|pending|stuck|certificate|income|community|caste|nativity|ration|pension|revenue|tahsildar|e-?sevai|e-?district|தாமதம்|சான்றிதழ்|लंबित|प्रमाणपत्र|विलांब|தாசில்தார்|വിಳಂಬ|ताखیر/i.test(
      isFollowUp ? recentCombined : text,
    );

  const welfareMatch =
    /scheme|welfare|ration|pds|pension|farmer|pm-?kisan|housing|health|ayushman|benefit|dbt|திட்டம்|योजना|పథకం|പദ്ധതി|ಯೋಜನೆ|প্রকল্প|યોજના|ਯੋਜਨਾ|ଯୋଜନା|اسکیم/i.test(
      isFollowUp ? recentCombined : text,
    );

  let primaryDomain: CitizenIntentDomain = 'general_guidance';
  if (params.hasAttachment) {
    primaryDomain = 'document_analysis';
  } else if (scholarshipMatch) {
    primaryDomain = 'scholarship';
  } else if (civicMatch) {
    primaryDomain = 'civic_complaint';
  } else if (delayOrCertificateMatch) {
    primaryDomain = 'certificate_delay';
  } else if (welfareMatch) {
    primaryDomain = 'welfare_scheme';
  }

  const secondaryDomains: string[] = [];
  if (/garbage|waste|trash|குப்பை|कचरा/i.test(recentCombined)) secondaryDomains.push('garbage');
  if (/streetlight|street light|lamp|தெருவிளக்கு/i.test(recentCombined)) secondaryDomains.push('streetlight');
  if (/water|pipeline|தண்ணீர்|पानी/i.test(recentCombined)) secondaryDomains.push('water');
  if (/drainage|sewage|சாக்கடை/i.test(recentCombined)) secondaryDomains.push('drainage');
  if (/road|pothole|சாலை|सड़क/i.test(recentCombined)) secondaryDomains.push('roads');
  if (/delay|pending|stuck|two months|weeks|தாமத|लंबित/i.test(recentCombined)) secondaryDomains.push('delay');
  if (/ration|pds/i.test(recentCombined)) secondaryDomains.push('ration');
  if (/pension/i.test(recentCombined)) secondaryDomains.push('pension');
  if (/certificate|income|caste|community|சான்றிதழ்|प्रमाणपत्र/i.test(recentCombined)) secondaryDomains.push('certificate');

  let stateHint: string | null = null;
  if (/tamil\s*nadu|chennai|madurai|coimbatore|trichy|salem|e-?sevai|தமிழ்நாடு/i.test(recentCombined) || params.language === 'Tamil') {
    stateHint = 'Tamil Nadu';
  } else if (/maharashtra|mumbai|pune|nagpur/i.test(recentCombined) || params.language === 'Marathi') {
    stateHint = 'Maharashtra';
  } else if (/kerala|kochi|thiruvananthapuram/i.test(recentCombined) || params.language === 'Malayalam') {
    stateHint = 'Kerala';
  } else if (/karnataka|bengaluru|bangalore|mysuru/i.test(recentCombined) || params.language === 'Kannada') {
    stateHint = 'Karnataka';
  } else if (/telangana|hyderabad|andhra/i.test(recentCombined) || params.language === 'Telugu') {
    stateHint = 'Andhra Pradesh / Telangana';
  } else if (/west bengal|kolkata/i.test(recentCombined) || params.language === 'Bengali') {
    stateHint = 'West Bengal';
  } else if (/gujarat|ahmedabad|surat/i.test(recentCombined) || params.language === 'Gujarati') {
    stateHint = 'Gujarat';
  } else if (/punjab|chandigarh|ludhiana/i.test(recentCombined) || params.language === 'Punjabi') {
    stateHint = 'Punjab';
  } else if (/odisha|bhubaneswar/i.test(recentCombined) || params.language === 'Odia') {
    stateHint = 'Odisha';
  }

  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const isGreetingOnly = /^(hi|hello|hey|vanakkam|namaste|good morning|good evening|வணக்கம்|नमस्ते)[!.\s]*$/i.test(
    text.trim(),
  );

  const needsSearch =
    !isGreetingOnly &&
    (primaryDomain !== 'general_guidance' || wordCount >= 5 || params.hasAttachment);

  const needsLetterDraft =
    primaryDomain === 'civic_complaint' ||
    secondaryDomains.includes('delay') ||
    /letter|draft|complaint|write|கடிதம்|पत्र/i.test(text);

  const needsClarificationCheck = wordCount <= 10 && !params.hasAttachment && !isGreetingOnly;

  const complexity: 'simple' | 'standard' | 'complex' = isGreetingOnly
    ? 'simple'
    : params.hasAttachment || secondaryDomains.length >= 2 || needsLetterDraft
      ? 'complex'
      : 'standard';

  return {
    primaryDomain,
    secondaryDomains,
    stateHint,
    needsSearch,
    needsLetterDraft,
    needsClarificationCheck,
    isFollowUp,
    complexity,
  };
}

export interface StagedAgentSelection {
  stage1Understanding: SpecialistAgentDefinition[];
  stage2Specialists: SpecialistAgentDefinition[];
  stage3Verification: SpecialistAgentDefinition[];
  allSelected: SpecialistAgentDefinition[];
}

/**
 * Dynamically selects only the relevant specialist agents from the 126-agent registry.
 * Simple queries activate 5-7 agents; complex research/document queries activate 9-14 agents.
 */
export function selectSpecialistAgents(params: {
  intent: ClassifiedIntent;
  language: string;
  enableSearch: boolean;
  hasAttachment: boolean;
}): StagedAgentSelection {
  const pick = (ids: string[]): SpecialistAgentDefinition[] => {
    const out: SpecialistAgentDefinition[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) continue;
      const def = AGENT_BY_ID[id];
      if (def) {
        seen.add(id);
        out.push(def);
      }
    }
    return out;
  };

  // Stage 1: Understanding, Context, Language & Security
  const stage1Ids: string[] = [
    'agent_001_conversation',
    'agent_002_intent_recognition',
    'agent_118_privacy_protection',
  ];

  if (params.intent.isFollowUp) {
    stage1Ids.push('agent_003_context_understanding', 'agent_123_context_compression');
  }
  if (params.intent.needsClarificationCheck) {
    stage1Ids.push('agent_008_ambiguity_detection', 'agent_004_follow_up');
  }

  const langAgent = LANGUAGE_AGENT_MAP[params.language];
  if (langAgent) {
    stage1Ids.push(langAgent);
  } else {
    stage1Ids.push('agent_006_language_identification');
  }

  // Stage 2: Domain Specialists & Research (strictly scoped to intent)
  const stage2Ids: string[] = [];
  const { primaryDomain, secondaryDomains, stateHint } = params.intent;

  if (primaryDomain === 'scholarship') {
    stage2Ids.push(
      'agent_026_scholarship_discovery',
      'agent_027_scholarship_eligibility',
      'agent_035_scholarship_application_guidance',
      'agent_126_citizen_solution',
    );
    if (secondaryDomains.includes('delay')) {
      stage2Ids.push('agent_064_service_delay');
    }
  } else if (primaryDomain === 'civic_complaint') {
    stage2Ids.push(
      'agent_041_civic_complaint',
      'agent_049_local_authority_identification',
      'agent_050_public_grievance',
    );
    if (secondaryDomains.includes('garbage')) stage2Ids.push('agent_042_garbage_management');
    if (secondaryDomains.includes('streetlight')) stage2Ids.push('agent_047_streetlight');
    if (secondaryDomains.includes('water')) stage2Ids.push('agent_044_water_supply');
    if (secondaryDomains.includes('drainage')) stage2Ids.push('agent_045_drainage');
    if (secondaryDomains.includes('roads')) stage2Ids.push('agent_046_road_maintenance');
    stage2Ids.push('agent_084_complaint_letter_generation');
  } else if (primaryDomain === 'certificate_delay') {
    stage2Ids.push(
      'agent_056_certificate_services',
      'agent_064_service_delay',
      'agent_065_application_guidance',
      'agent_126_citizen_solution',
    );
    if (secondaryDomains.includes('delay')) {
      stage2Ids.push('agent_085_follow_up_letter_generation');
    }
  } else if (primaryDomain === 'welfare_scheme') {
    stage2Ids.push('agent_061_welfare_scheme', 'agent_014_central_government_services', 'agent_126_citizen_solution');
    if (secondaryDomains.includes('ration')) stage2Ids.push('agent_059_ration_card_guidance');
    if (secondaryDomains.includes('pension')) stage2Ids.push('agent_060_pension_scheme');
  } else if (primaryDomain === 'document_analysis' || params.hasAttachment) {
    stage2Ids.push(
      'agent_071_document_understanding',
      'agent_073_ocr_processing',
      'agent_074_government_notice',
      'agent_078_date_extraction',
      'agent_079_requirement_extraction',
    );
  } else {
    // Simple general query: lightweight specialist set
    stage2Ids.push('agent_011_government_research', 'agent_126_citizen_solution');
  }

  if (stateHint === 'Tamil Nadu' && params.intent.complexity !== 'simple') {
    stage2Ids.push('agent_016_tamil_nadu_services');
  }

  if (params.enableSearch && params.intent.needsSearch) {
    stage2Ids.push('agent_011_government_research', 'agent_086_web_search');
  }

  // Stage 3: Verification, Hallucination Check & Voice Response
  const stage3Ids: string[] = [];
  if (params.enableSearch && params.intent.needsSearch) {
    stage3Ids.push('agent_087_official_website_verification', 'agent_093_official_link_validation');
  }
  stage3Ids.push(
    'agent_117_hallucination_detection',
    'agent_010_final_response',
    'agent_111_speech_response',
  );

  // Deduplicate across stages while keeping stage boundaries
  const seenGlobal = new Set<string>();
  const dedupe = (items: SpecialistAgentDefinition[]) =>
    items.filter((item) => {
      if (seenGlobal.has(item.id)) return false;
      seenGlobal.add(item.id);
      return true;
    });

  const stage1Understanding = dedupe(pick(stage1Ids)).slice(0, 4);
  // Cap Stage 2 at 6 specialists to maintain efficiency and avoid over-activation
  const stage2Specialists = dedupe(pick(stage2Ids)).slice(0, 6);
  const stage3Verification = dedupe(pick(stage3Ids)).slice(0, 5);

  return {
    stage1Understanding,
    stage2Specialists,
    stage3Verification,
    allSelected: [...stage1Understanding, ...stage2Specialists, ...stage3Verification],
  };
}
