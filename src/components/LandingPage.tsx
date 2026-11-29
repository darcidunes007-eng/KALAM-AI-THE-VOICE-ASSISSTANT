import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Compass,
  FileSearch,
  Globe,
  GraduationCap,
  Languages,
  Landmark,
  Megaphone,
  Mic,
  X,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../utils/languages';
import { AmbientBackdrop } from './AmbientBackdrop';
import { Navbar } from './Navbar';

const UnitySculpture3D = React.lazy(() =>
  import('./UnitySculpture3D').then((m) => ({ default: m.UnitySculpture3D })),
);

const INDIAN_UNITY_IMG = '/src/assets/images/indian_unity_showcase_1795946043795.jpg';
const CIVIC_BRIDGE_IMG = '/src/assets/images/citizen_civic_bridge_1795944570682.jpg';
const DOCUMENT_GOLD_IMG = '/src/assets/images/document_intelligence_gold_1795944570992.jpg';

interface LandingPageProps {
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  onOpenAuth: () => void;
  onLaunchAssistant: (initialPrompt?: string, initialTab?: 'assistant' | 'services' | 'languages') => void;
  userDisplayName: string | null;
}

const FEATURES = [
  {
    index: '01',
    title: 'Voice AI Assistant',
    description: 'Speak naturally in your preferred language and listen to clear, calm guidance at your own pace.',
    icon: Mic,
    prompt: 'Hello KALAM AI, I want to learn how to use voice assistance to find a government service.',
    tab: 'assistant' as const,
  },
  {
    index: '02',
    title: 'Government Scheme Discovery',
    description: 'Identify central and state welfare schemes tailored to your livelihood, family, or education needs.',
    icon: Landmark,
    prompt: 'What central and state government welfare schemes might a rural or urban family be eligible for?',
    tab: 'assistant' as const,
  },
  {
    index: '03',
    title: 'Scholarship Assistance',
    description: 'Check eligibility requirements, document checklists, and verified National Scholarship Portal pathways.',
    icon: GraduationCap,
    prompt: 'How can I apply for a scholarship?',
    tab: 'assistant' as const,
  },
  {
    index: '04',
    title: 'Civic Complaint Guidance',
    description: 'Pinpoint the responsible municipal department and draft polite, structured civic grievance letters.',
    icon: Megaphone,
    prompt: 'Where can I report garbage problems and broken streetlights in my locality?',
    tab: 'assistant' as const,
  },
  {
    index: '05',
    title: 'Government Website Finder',
    description: 'Search live web records prioritizing authentic .gov.in and .nic.in domains so you avoid misleading links.',
    icon: Compass,
    prompt: '',
    tab: 'services' as const,
  },
  {
    index: '06',
    title: 'Document Understanding',
    description: 'Upload photos of official notices, status screenshots, or civic issues for plain-language explanations.',
    icon: FileSearch,
    prompt: 'I would like to upload an official notice or application screenshot to understand what it means.',
    tab: 'assistant' as const,
  },
  {
    index: '07',
    title: 'Multilingual Support',
    description: 'Converse fluently across 12 Indian languages with culturally clear explanations of official terminology.',
    icon: Languages,
    prompt: '',
    tab: 'languages' as const,
  },
  {
    index: '08',
    title: 'Application Guidance',
    description: 'Understand pending certificates, escalation channels, and polite follow-up requests without guesswork.',
    icon: BookOpen,
    prompt: 'My application has been delayed. What should I do?',
    tab: 'assistant' as const,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose Your Language',
    detail: 'Select from 12 Indian languages including Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, and English.',
  },
  {
    step: '02',
    title: 'Explain Your Problem',
    detail: 'Tap the microphone to speak naturally, type your question, or attach an official notice or photo.',
  },
  {
    step: '03',
    title: 'AI Understands Your Situation',
    detail: 'KALAM AI identifies the topic, the likely government department, and asks concise clarifying questions if needed.',
  },
  {
    step: '04',
    title: 'Find Relevant Information',
    detail: 'Live grounded search looks up current government portals, prioritizing verified .gov.in and .nic.in domains.',
  },
  {
    step: '05',
    title: 'Receive Clear Guidance',
    detail: 'Read structured steps, listen with Play/Pause voice controls, or edit a drafted civic complaint letter.',
  },
  {
    step: '06',
    title: 'Access the Official Website',
    detail: 'Open verified official portal cards directly to review official rules and complete your submission safely.',
  },
];

const EXAMPLE_QUESTIONS = [
  'How can I apply for a scholarship?',
  'My application has been delayed. What should I do?',
  'Where can I report garbage problems?',
  'Which government department handles this issue?',
  'How can I find the correct application website?',
];

type LegalTopic = 'privacy' | 'terms' | 'contact' | 'disclaimer' | null;

export function LandingPage({
  selectedLanguage,
  onSelectLanguage,
  onOpenAuth,
  onLaunchAssistant,
  userDisplayName,
}: LandingPageProps) {
  const scrollProgressRef = useRef(0);
  const [envIndex, setEnvIndex] = useState(0);
  const [legalModal, setLegalModal] = useState<LegalTopic>(null);

  useEffect(() => {
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      scrollProgressRef.current = progress;
      const nextEnv = progress < 0.22 ? 0 : progress < 0.5 ? 1 : progress < 0.78 ? 2 : 3;
      setEnvIndex((prev) => (prev === nextEnv ? prev : nextEnv));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="relative min-h-screen bg-[#08090D] text-[#F7F3EA]">
      <AmbientBackdrop environmentIndex={envIndex} />
      <Navbar
        selectedLanguage={selectedLanguage}
        onSelectLanguage={onSelectLanguage}
        onOpenAuth={onOpenAuth}
        onStartAssistant={() => (userDisplayName ? onLaunchAssistant() : onOpenAuth())}
        userDisplayName={userDisplayName}
      />

      <main className="relative z-10">
        {/* SECTION 2: CINEMATIC HERO (ENVIRONMENT 1 — MIDNIGHT ENTRANCE) */}
        <section
          id="home"
          className="min-h-screen pt-28 pb-16 px-4 sm:px-6 flex flex-col justify-center"
        >
          <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 min-w-0 space-y-7">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                <span className="whitespace-nowrap">Independent Citizen Assistance</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">12 Indian Languages</span>
              </div>

              <h1
                className="font-display font-semibold tracking-tight text-[#F7F3EA] leading-[1.06]"
                style={{ fontSize: 'clamp(2.5rem, 4.5vw, 4.25rem)', textWrap: 'balance' }}
              >
                Government Services, Made Simpler.
              </h1>

              <p className="text-base sm:text-lg text-[#AAA6A0] leading-relaxed max-w-xl">
                An intelligent companion that helps you understand government services, discover opportunities, and find the right information in your language.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onLaunchAssistant()}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#D4AF70] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E] transition-colors shadow-lg whitespace-nowrap shrink-0"
                >
                  <Mic className="w-4 h-4" />
                  <span>Start Talking</span>
                </button>

                <a
                  href="#about"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-[#D4AF70]/35 text-[#F7F3EA] text-sm font-medium hover:border-[#D4AF70] hover:bg-[#171821] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore KALAM AI</span>
                  <ArrowRight className="w-4 h-4 text-[#D4AF70]" />
                </a>
              </div>

              <div className="pt-4 border-t border-[#D4AF70]/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#AAA6A0]">
                <span>Voice-first guidance</span>
                <span aria-hidden="true">·</span>
                <span>Verified official domain search</span>
                <span aria-hidden="true">·</span>
                <span>Document & photo reading</span>
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0 relative flex items-center justify-center">
              <div className="w-full max-w-[580px] aspect-square relative overflow-hidden">
                <Suspense
                  fallback={
                    <img
                      src={INDIAN_UNITY_IMG}
                      alt="Obsidian and champagne gold emblem symbolizing Indian unity"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-90 rounded-3xl"
                    />
                  }
                >
                  <UnitySculpture3D
                    scrollProgressRef={scrollProgressRef}
                    fallbackImageSrc={INDIAN_UNITY_IMG}
                  />
                </Suspense>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#08090D] via-[#08090D]/60 to-transparent"
                />
              </div>
            </div>
          </div>

          <div className="mt-10 flex justify-center">
            <a
              href="#about"
              aria-label="Scroll to explore KALAM AI"
              className="inline-flex flex-col items-center gap-1.5 text-xs text-[#AAA6A0] hover:text-[#D4AF70] transition-colors"
            >
              <span>Scroll to explore</span>
              <ChevronDown className="w-4 h-4 animate-float-slow text-[#D4AF70]" />
            </a>
          </div>
        </section>

        {/* SECTION 3: INTRODUCTION (ENVIRONMENT 2 — INDIAN UNITY WORLD) */}
        <section id="about" className="py-24 px-4 sm:px-6 border-t border-[#D4AF70]/15">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#D4AF70]/20 bg-[#171821] min-h-[340px]">
              <img
                src={INDIAN_UNITY_IMG}
                alt="Diverse Indian citizens united beneath champagne gold arches and a 24-spoke wheel"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08090D]/75 via-transparent to-transparent" />
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                Why KALAM AI Exists
              </p>
              <h2
                className="font-display font-semibold text-[#F7F3EA] leading-tight"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Built for Every Citizen Navigating Complex Public Systems
              </h2>
              <p className="text-[#AAA6A0] leading-relaxed">
                Public welfare schemes, student scholarships, municipal grievance portals, and certificate offices often live across dozens of disconnected websites written in dense administrative English. KALAM AI bridges that gap with calm, structured guidance in your own language.
              </p>

              <div className="grid sm:grid-cols-2 gap-6 pt-2">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[#F5D78E]">Who Can Use It</h3>
                  <p className="text-sm text-[#AAA6A0] leading-relaxed">
                    Students seeking scholarships, families checking scheme eligibility, senior citizens, and residents reporting local civic issues.
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-[#F5D78E]">How Voice & Multilingual AI Help</h3>
                  <p className="text-sm text-[#AAA6A0] leading-relaxed">
                    Speak naturally in Tamil, Hindi, Telugu, Malayalam, English, or 7 other languages. The assistant explains complex terms clearly and searches official websites in real time.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: FEATURE SHOWCASE */}
        <section id="features" className="py-24 px-4 sm:px-6 border-t border-[#D4AF70]/15 bg-[#101117]/60">
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                Core Capabilities
              </p>
              <h2
                className="font-display font-semibold text-[#F7F3EA]"
                style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
              >
                Eight Practical Ways KALAM AI Assists You
              </h2>
              <p className="text-sm sm:text-base text-[#AAA6A0]">
                Select any capability below to open the live assistant configured for that task.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.index}
                    data-cursor-card="true"
                    className="group flex flex-col justify-between p-6 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 hover:border-[#D4AF70]/60 transition-colors"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tabular text-xs text-[#D4AF70]">{feat.index}.</span>
                        <Icon className="w-5 h-5 text-[#D4AF70] group-hover:text-[#F5D78E] transition-colors" />
                      </div>
                      <h3 className="text-base font-semibold text-[#F7F3EA]">{feat.title}</h3>
                      <p className="text-sm text-[#AAA6A0] leading-relaxed">{feat.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchAssistant(feat.prompt || undefined, feat.tab)}
                      className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF70] group-hover:text-[#F5D78E] transition-colors text-left"
                    >
                      <span>Open in Assistant</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 5: HOW KALAM AI WORKS (ENVIRONMENT 3 — FUTURISTIC AI ENVIRONMENT) */}
        <section id="how-it-works" className="py-24 px-4 sm:px-6 border-t border-[#D4AF70]/15">
          <div className="max-w-7xl mx-auto space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                  Guided Reasoning Flow
                </p>
                <h2
                  className="font-display font-semibold text-[#F7F3EA]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
                >
                  From Spoken Question to Verified Official Portal
                </h2>
              </div>
              <p className="text-sm text-[#AAA6A0] max-w-md">
                Every request passes through language understanding, missing-detail checks, and live web grounding before returning clear next steps.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div
                  key={item.step}
                  data-cursor-card="true"
                  className="p-6 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular text-xs font-semibold text-[#08090D] bg-[#D4AF70] px-2.5 py-1 rounded-md">
                      Step {item.step}
                    </span>
                    <div className="h-[1px] flex-1 bg-[#D4AF70]/20" />
                  </div>
                  <h3 className="text-base font-semibold text-[#F7F3EA]">{item.title}</h3>
                  <p className="text-sm text-[#AAA6A0] leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 6: AI ASSISTANCE SHOWCASE & REAL-WORLD EXPERIENCE (ENVIRONMENT 4) */}
        <section id="showcase" className="py-24 px-4 sm:px-6 border-t border-[#D4AF70]/15 bg-[#101117]/60">
          <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                  Try Real Citizen Questions
                </p>
                <h2
                  className="font-display font-semibold text-[#F7F3EA]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
                >
                  Ask in Plain Words, Receive Real Grounded Answers
                </h2>
                <p className="text-sm sm:text-base text-[#AAA6A0] leading-relaxed">
                  Click any illustrative question below to send it directly to the live KALAM AI backend powered by Gemini and real-time government search.
                </p>
              </div>

              <div className="space-y-3">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onLaunchAssistant(q, 'assistant')}
                    className="w-full flex items-center justify-between gap-4 p-4 rounded-xl bg-[#171821] border border-[#D4AF70]/20 hover:border-[#D4AF70]/65 hover:bg-[#20212B] text-left transition-colors group"
                  >
                    <span className="text-sm text-[#F7F3EA] group-hover:text-[#F5D78E] transition-colors">
                      &ldquo;{q}&rdquo;
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#D4AF70] shrink-0 transition-transform group-hover:translate-x-1" />
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-5">
              <div className="rounded-2xl overflow-hidden bg-[#171821] border border-[#D4AF70]/20 flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-[#0D0F16]">
                  <img
                    src={CIVIC_BRIDGE_IMG}
                    alt="Architectural civic courtyard illuminated at night"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2">
                  <h3 className="text-sm font-semibold text-[#F7F3EA]">Civic & Grievance Navigation</h3>
                  <p className="text-xs text-[#AAA6A0] leading-relaxed">
                    Identify municipal wards, grievance portals like CPGRAMS, and prepare polite editable complaint letters.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden bg-[#171821] border border-[#D4AF70]/20 flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-[#0D0F16]">
                  <img
                    src={DOCUMENT_GOLD_IMG}
                    alt="Official ivory documents beside a black and gold stylus"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2">
                  <h3 className="text-sm font-semibold text-[#F7F3EA]">Document & Notice Clarity</h3>
                  <p className="text-xs text-[#AAA6A0] leading-relaxed">
                    Upload screenshots, official notices, or forms so KALAM AI extracts visible dates and explains next steps.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: LANGUAGE SHOWCASE */}
        <section id="languages" className="py-24 px-4 sm:px-6 border-t border-[#D4AF70]/15">
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-3 max-w-2xl">
                <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                  Multilingual Accessibility
                </p>
                <h2
                  className="font-display font-semibold text-[#F7F3EA]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
                >
                  Twelve Languages Across India
                </h2>
                <p className="text-sm text-[#AAA6A0]">
                  Select your preferred language below. Your choice carries directly into the voice assistant and AI explanations.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#D4AF70]">
                <Globe className="w-4 h-4" />
                <span>Active: {selectedLanguage}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isActive = selectedLanguage === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => onSelectLanguage(lang.id)}
                    aria-pressed={isActive}
                    data-cursor-card="true"
                    className={`p-5 rounded-2xl text-left transition-colors border ${
                      isActive
                        ? 'bg-[#20212B] border-[#D4AF70] shadow-md'
                        : 'bg-[#171821] border-[#D4AF70]/20 hover:border-[#D4AF70]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xl font-semibold text-[#F7F3EA]" dir={lang.rtl ? 'rtl' : 'ltr'}>
                        {lang.nativeName}
                      </span>
                      {isActive && (
                        <span className="text-[11px] font-medium text-[#F5D78E] shrink-0">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs text-[#AAA6A0]">
                      <span>{lang.englishName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lang.scriptName}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 8: FINAL CALL TO ACTION */}
        <section className="py-24 px-4 sm:px-6 border-t border-[#D4AF70]/15 bg-[#101117]/80">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <h2
              className="font-display font-semibold text-[#F7F3EA]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Your Voice Deserves to Be Heard.
            </h2>
            <p className="text-base sm:text-lg text-[#AAA6A0] max-w-2xl mx-auto">
              Start discovering the right information and take the next step with KALAM AI.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onLaunchAssistant()}
                className="inline-flex items-center gap-2.5 px-8 py-4 rounded-xl bg-[#D4AF70] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E] transition-colors shadow-lg"
              >
                <Mic className="w-4 h-4" />
                <span>Talk to KALAM AI</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 9: QUIET FOOTER & LEGAL DISCLAIMER */}
      <footer className="relative z-10 border-t border-[#D4AF70]/20 bg-[#08090D] py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="font-display text-lg font-semibold text-[#F7F3EA]">KALAM AI</p>
              <p className="text-xs text-[#AAA6A0] max-w-xl leading-relaxed">
                Disclaimer: KALAM AI is an independent citizen assistance platform and is not an official government service, ministry, or authority. Always confirm final eligibility, fees, and deadlines directly on verified .gov.in or .nic.in portals.
              </p>
            </div>

            <nav aria-label="Footer Navigation" className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#AAA6A0]">
              <a href="#about" className="hover:text-[#F7F3EA] transition-colors">
                About KALAM AI
              </a>
              <a href="#features" className="hover:text-[#F7F3EA] transition-colors">
                Features
              </a>
              <a href="#languages" className="hover:text-[#F7F3EA] transition-colors">
                Supported Languages
              </a>
              <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-[#F7F3EA] transition-colors">
                Privacy Policy
              </button>
              <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-[#F7F3EA] transition-colors">
                Terms and Conditions
              </button>
              <button type="button" onClick={() => setLegalModal('contact')} className="hover:text-[#F7F3EA] transition-colors">
                Contact
              </button>
              <button type="button" onClick={() => setLegalModal('disclaimer')} className="hover:text-[#F7F3EA] transition-colors">
                Disclaimer
              </button>
            </nav>
          </div>
        </div>
      </footer>

      {/* Legal & Contact Info Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full rounded-2xl bg-[#171821] border border-[#D4AF70]/30 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="legal-modal-title" className="text-lg font-display font-semibold text-[#F7F3EA]">
                {legalModal === 'privacy' && 'Privacy Policy'}
                {legalModal === 'terms' && 'Terms and Conditions'}
                {legalModal === 'contact' && 'Contact & Support'}
                {legalModal === 'disclaimer' && 'Independent Platform Disclaimer'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-[#AAA6A0] hover:text-[#F7F3EA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-[#AAA6A0] leading-relaxed space-y-3">
              {legalModal === 'privacy' && (
                <>
                  <p>
                    KALAM AI minimizes personal data collection. Never enter passwords, bank PINs, OTPs, or sensitive identity numbers into chat or document uploads.
                  </p>
                  <p>
                    Signed-in users store only their chosen language preferences and their own conversation history in isolated Firestore user collections. Uploaded images or documents are analyzed transiently on the server and are not permanently archived.
                  </p>
                </>
              )}
              {legalModal === 'terms' && (
                <>
                  <p>
                    KALAM AI provides informational guidance and draft letters to help citizens navigate public services. We do not submit applications or grievances on your behalf.
                  </p>
                  <p>
                    You remain responsible for reviewing any drafted letter and verifying eligibility rules and submission deadlines on official government websites.
                  </p>
                </>
              )}
              {legalModal === 'contact' && (
                <>
                  <p>
                    For citizen feedback, accessibility requests, or technical inquiries regarding KALAM AI, please reach out through your local deployment administrator or project repository support channel.
                  </p>
                  <p>
                    For urgent civic grievances, always contact your local municipal helpline or the official CPGRAMS portal (pgportal.gov.in).
                  </p>
                </>
              )}
              {legalModal === 'disclaimer' && (
                <p>
                  KALAM AI is an independent assistance platform and is not affiliated with, endorsed by, or an official service of the Government of India or any State Government.
                </p>
              )}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-5 py-2 rounded-lg bg-[#D4AF70] text-[#08090D] text-xs font-semibold hover:bg-[#F5D78E]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
