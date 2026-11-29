export type SupportedLanguage =
  | 'English'
  | 'Tamil'
  | 'Hindi'
  | 'Telugu'
  | 'Malayalam'
  | 'Kannada'
  | 'Bengali'
  | 'Marathi'
  | 'Gujarati'
  | 'Punjabi'
  | 'Odia'
  | 'Urdu';

export interface LanguageConfig {
  id: SupportedLanguage;
  englishName: string;
  nativeName: string;
  scriptName: string;
  bcp47: string;
  rtl: boolean;
  greeting: string;
  micPromptLabel: string;
  starterPrompts: string[];
}

export const SUPPORTED_LANGUAGES: LanguageConfig[] = [
  {
    id: 'English',
    englishName: 'English',
    nativeName: 'English',
    scriptName: 'Latin (India)',
    bcp47: 'en-IN',
    rtl: false,
    greeting: 'How can I help you navigate government services today?',
    micPromptLabel: 'Tap microphone and speak in English',
    starterPrompts: [
      'How can I apply for a central or state scholarship?',
      'My certificate application has been pending for weeks. What should I do?',
      'Where can I report uncollected garbage and broken streetlights in my ward?',
    ],
  },
  {
    id: 'Tamil',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    scriptName: 'Tamil Script',
    bcp47: 'ta-IN',
    rtl: false,
    greeting: 'அரசு சேவைகள் மற்றும் திட்டங்கள் குறித்து இன்று நான் உங்களுக்கு எவ்வாறு உதவ முடியும்?',
    micPromptLabel: 'மைக்ரோஃபோனைத் தட்டி தமிழில் பேசுங்கள்',
    starterPrompts: [
      'தமிழ்நாடு மற்றும் மத்திய அரசு கல்வி உதவித்தொகைக்கு எப்படி விண்ணப்பிப்பது?',
      'என் வருமானச் சான்றிதழ் விண்ணப்பம் தாமதமாகிறது. என்ன செய்ய வேண்டும்?',
      'எங்கள் தெருவில் குப்பை அகற்றப்படவில்லை மற்றும் தெருவிளக்கு எரியவில்லை. எங்கு புகார் செய்வது?',
    ],
  },
  {
    id: 'Hindi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    scriptName: 'Devanagari',
    bcp47: 'hi-IN',
    rtl: false,
    greeting: 'आज मैं सरकारी सेवाओं, योजनाओं या शिकायतों में आपकी क्या सहायता कर सकता हूँ?',
    micPromptLabel: 'माइक्रोफ़ोन दबाएं और हिन्दी में बोलें',
    starterPrompts: [
      'मैं छात्रवृत्ति योजना के लिए ऑनलाइन आवेदन कैसे कर सकता हूँ?',
      'मेरा प्रमाणपत्र आवेदन कई हफ्तों से लंबित है, आगे क्या कदम उठाऊँ?',
      'अपने क्षेत्र में कचरा और सड़क की समस्या की आधिकारिक शिकायत कहाँ दर्ज करें?',
    ],
  },
  {
    id: 'Telugu',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    scriptName: 'Telugu Script',
    bcp47: 'te-IN',
    rtl: false,
    greeting: 'ప్రభుత్వ సేవలు మరియు పథకాల గురించి ఈరోజు నేను మీకు ఎలా సహాయం చేయగలను?',
    micPromptLabel: 'మైక్రోఫోన్ నొక్కి తెలుగులో మాట్లాడండి',
    starterPrompts: [
      'నేను విద్యార్థి స్కాలర్‌షిప్ కోసం ఎలా దరఖాస్తు చేయాలి?',
      'నా దరఖాస్తు ఆలస్యమైంది, తదుపరి ఏమి చేయాలి?',
      'మా వీధిలో చెత్త మరియు వీధి దీపాల సమస్యపై ఎక్కడ ఫిర్యాదు చేయాలి?',
    ],
  },
  {
    id: 'Malayalam',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    scriptName: 'Malayalam Script',
    bcp47: 'ml-IN',
    rtl: false,
    greeting: 'സർക്കാർ സേവനങ്ങളെയും പദ്ധതികളെയും കുറിച്ച് ഇന്ന് ഞാൻ നിങ്ങളെ എങ്ങനെ സഹായിക്കാം?',
    micPromptLabel: 'മൈക്രോഫോൺ ടാപ്പ് ചെയ്ത് മലയാളത്തിൽ സംസാരിക്കുക',
    starterPrompts: [
      'സ്കോളർഷിപ്പിനായി ഓൺലൈനിൽ എങ്ങനെ അപേക്ഷിക്കാം?',
      'എന്റെ സർട്ടിഫിക്കറ്റ് അപേക്ഷ വൈകുന്നു, ഞാൻ എന്താണ് ചെയ്യേണ്ടത്?',
      'മാലിന്യ ശേഖരണവും റോഡ് തകരാറും എവിടെ പരാതിപ്പെടാം?',
    ],
  },
  {
    id: 'Kannada',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    scriptName: 'Kannada Script',
    bcp47: 'kn-IN',
    rtl: false,
    greeting: 'ಸರ್ಕಾರಿ ಸೇವೆಗಳು ಮತ್ತು ಯೋಜನೆಗಳ ಕುರಿತು ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?',
    micPromptLabel: 'ಮೈಕ್ರೋಫೋನ್ ಒತ್ತಿ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ',
    starterPrompts: [
      'ವಿದ್ಯಾರ್ಥಿವೇತನಕ್ಕೆ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಹೇಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಬೇಕು?',
      'ನನ್ನ ಪ್ರಮಾಣಪತ್ರ ಅರ್ಜಿ ವಿಳಂಬವಾಗಿದೆ. ಮುಂದೇನು ಮಾಡಬೇಕು?',
      'ನಮ್ಮ ಬಡಾವಣೆಯಲ್ಲಿ ಕಸ ಮತ್ತು ಬೀದಿ ದೀಪದ ಸಮಸ್ಯೆಯನ್ನು ಎಲ್ಲಿ ದೂರು ನೀಡಬೇಕು?',
    ],
  },
  {
    id: 'Bengali',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    scriptName: 'Bengali Script',
    bcp47: 'bn-IN',
    rtl: false,
    greeting: 'সরকারি পরিষেবা ও প্রকল্প সম্পর্কে আজ আমি আপনাকে কীভাবে সাহায্য করতে পারি?',
    micPromptLabel: 'মাইক্রোফোন ট্যাপ করে বাংলায় বলুন',
    starterPrompts: [
      'আমি কীভাবে সরকারি বৃত্তির জন্য আবেদন করতে পারি?',
      'আমার আবেদনপত্রটি দেরি হচ্ছে, এখন কী করা উচিত?',
      'এলাকার আবর্জনা ও রাস্তার আলোর সমস্যার অভিযোগ কোথায় জানাব?',
    ],
  },
  {
    id: 'Marathi',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    scriptName: 'Devanagari',
    bcp47: 'mr-IN',
    rtl: false,
    greeting: 'सरकारी सेवा आणि योजनांबाबत आज मी तुम्हाला कशी मदत करू शकतो?',
    micPromptLabel: 'मायक्रोफोन दाबा आणि मराठीत बोला',
    starterPrompts: [
      'मी शिष्यवृत्ती योजनेसाठी अर्ज कसा करू शकतो?',
      'माझा दाखला अर्ज प्रलंबित आहे, पुढे काय करावे?',
      'कचरा आणि रस्त्यांच्या तक्रारी कुठे नोंदवाव्यात?',
    ],
  },
  {
    id: 'Gujarati',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    scriptName: 'Gujarati Script',
    bcp47: 'gu-IN',
    rtl: false,
    greeting: 'સરકારી સેવાઓ અને યોજનાઓ વિશે આજે હું તમને કેવી રીતે મદદ કરી શકું?',
    micPromptLabel: 'માઇક્રોફોન દબાવીને ગુજરાતીમાં બોલો',
    starterPrompts: [
      'હું શિષ્યવૃત્તિ માટે કેવી રીતે અરજી કરી શકું?',
      'મારી અરજીમાં વિલંબ થયો છે, મારે શું કરવું જોઈએ?',
      'કચરો અને સ્ટ્રીટ લાઇટની ફરિયાદ ક્યાં નોંધાવવી?',
    ],
  },
  {
    id: 'Punjabi',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    scriptName: 'Gurmukhi',
    bcp47: 'pa-IN',
    rtl: false,
    greeting: 'ਅੱਜ ਮੈਂ ਸਰਕਾਰੀ ਸੇਵਾਵਾਂ ਅਤੇ ਯੋਜਨਾਵਾਂ ਬਾਰੇ ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ?',
    micPromptLabel: 'ਮਾਈਕ੍ਰੋਫ਼ੋਨ ਦਬਾਓ ਅਤੇ ਪੰਜਾਬੀ ਵਿੱਚ ਬੋਲੋ',
    starterPrompts: [
      'ਮੈਂ ਸਕਾਲਰਸ਼ਿਪ ਲਈ ਅਰਜ਼ੀ ਕਿਵੇਂ ਦੇ ਸਕਦਾ ਹਾਂ?',
      'ਮੇਰੀ ਅਰਜ਼ੀ ਵਿੱਚ ਦੇਰੀ ਹੋ ਰਹੀ ਹੈ, ਮੈਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ?',
      'ਮੁਹੱਲੇ ਵਿੱਚ ਕੂੜੇ ਅਤੇ ਸੜਕ ਦੀ ਸਮੱਸਿਆ ਦੀ ਸ਼ਿਕਾਇਤ ਕਿੱਥੇ ਕਰਾਂ?',
    ],
  },
  {
    id: 'Odia',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    scriptName: 'Odia Script',
    bcp47: 'or-IN',
    rtl: false,
    greeting: 'ସରକାରୀ ସେବା ଓ ଯୋଜନା ବିଷୟରେ ଆଜି ମୁଁ ଆପଣଙ୍କୁ କିପରି ସାହାଯ୍ୟ କରିପାରିବି?',
    micPromptLabel: 'ମାଇକ୍ରୋଫୋନ୍ ଦବାଇ ଓଡ଼ିଆରେ କଥା ହୁଅନ୍ତୁ',
    starterPrompts: [
      'ମୁଁ ଛାତ୍ରବୃତ୍ତି ପାଇଁ କିପରି ଆବେଦନ କରିପାରିବି?',
      'ମୋର ଆବେଦନ ବିଳମ୍ବ ହେଉଛି, କଣ କରିବା ଉଚିତ୍?',
      'ଆବର୍ଜନା ଏବଂ ରାସ୍ତା ଆଲୋକ ସମସ୍ୟା ବିଷୟରେ କେଉଁଠାରେ ଅଭିଯୋଗ କରିବି?',
    ],
  },
  {
    id: 'Urdu',
    englishName: 'Urdu',
    nativeName: 'اردو',
    scriptName: 'Perso-Arabic',
    bcp47: 'ur-IN',
    rtl: true,
    greeting: 'آج میں سرکاری خدمات اور اسکیموں کے بارے میں آپ کی کس طرح مدد کر سکتا ہوں؟',
    micPromptLabel: 'مائیکروفون دبائیں اور اردو میں بولیں',
    starterPrompts: [
      'میں اسکالرشپ کے لیے آن لائن درخواست کیسے دے سکتا ہوں؟',
      'میری درخواست میں تاخیر ہو رہی ہے، مجھے کیا کرنا چاہیے؟',
      'کوڑا کرکٹ اور اسٹریٹ لائٹ کی شکایت کہاں درج کروائیں؟',
    ],
  },
];

export const LANGUAGE_MAP: Record<SupportedLanguage, LanguageConfig> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SupportedLanguage, LanguageConfig>,
);

export function isSupportedLanguage(val: unknown): val is SupportedLanguage {
  return typeof val === 'string' && val in LANGUAGE_MAP;
}

export function getLanguageConfig(lang: SupportedLanguage): LanguageConfig {
  return LANGUAGE_MAP[lang] ?? LANGUAGE_MAP.English;
}

/**
 * Matches a browser SpeechSynthesisVoice strictly for the requested language.
 * Returns null when no compatible voice exists rather than silently substituting English.
 */
export function matchBestSpeechVoice<T extends { lang: string; name?: string; localService?: boolean }>(
  voices: T[],
  bcp47: string,
): T | null {
  if (!voices || voices.length === 0) return null;
  const normalizedTarget = bcp47.toLowerCase();
  const baseLang = normalizedTarget.split('-')[0];

  const exact = voices.find((v) => v.lang.toLowerCase() === normalizedTarget);
  if (exact) return exact;

  const regionalMatch = voices.find((v) => v.lang.toLowerCase().startsWith(`${baseLang}-`));
  if (regionalMatch) return regionalMatch;

  const baseMatch = voices.find((v) => v.lang.toLowerCase() === baseLang);
  return baseMatch ?? null;
}

/**
 * Detects an Indian language when unambiguous native script characters are present.
 * Returns null for Latin text so user's explicit selection is never silently overridden.
 */
export function detectLanguageFromText(text: string): SupportedLanguage | null {
  const sample = text.trim();
  if (!sample) return null;

  if (/[\u0B80-\u0BFF]/.test(sample)) return 'Tamil';
  if (/[\u0C00-\u0C7F]/.test(sample)) return 'Telugu';
  if (/[\u0D00-\u0D7F]/.test(sample)) return 'Malayalam';
  if (/[\u0C80-\u0CFF]/.test(sample)) return 'Kannada';
  if (/[\u0980-\u09FF]/.test(sample)) return 'Bengali';
  if (/[\u0A80-\u0AFF]/.test(sample)) return 'Gujarati';
  if (/[\u0A00-\u0A7F]/.test(sample)) return 'Punjabi';
  if (/[\u0B00-\u0B7F]/.test(sample)) return 'Odia';
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(sample)) return 'Urdu';
  if (/[\u0900-\u097F]/.test(sample)) {
    // Distinguish Marathi markers vs Hindi Devanagari (use whitespace boundaries for Unicode)
    if (/[ळ]|(?:^|\s)(आहे|नाही|माझ्या|अर्जाची|तक्रार|कसे|काय)(?:\s|$)/.test(sample)) {
      return 'Marathi';
    }
    return 'Hindi';
  }
  return null;
}
