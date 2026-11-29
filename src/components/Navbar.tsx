import { useState } from 'react';
import { Globe, Menu, X } from 'lucide-react';
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from '../utils/languages';

interface NavbarProps {
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
  onOpenAuth: () => void;
  onStartAssistant: () => void;
  userDisplayName: string | null;
}

export function Navbar({
  selectedLanguage,
  onSelectLanguage,
  onOpenAuth,
  onStartAssistant,
  userDisplayName,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-4 sm:px-6 pt-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-5 py-3 rounded-2xl bg-[#101117]/90 border border-[#D4AF70]/20 shadow-lg">
        {/* Zone 1: Brand wordmark (single-line) */}
        <a
          href="#home"
          className="flex items-center gap-2.5 text-lg font-display font-semibold tracking-wide text-[#F7F3EA] whitespace-nowrap shrink-0"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="text-[#D4AF70] shrink-0"
          >
            <path
              d="M16 4C18.5 9.5 22 13 27 15.5C22 18 18.5 21.5 16 28C13.5 21.5 10 18 5 15.5C10 13 13.5 9.5 16 4Z"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx="16" cy="15.5" r="2.5" fill="currentColor" />
          </svg>
          <span>KALAM AI</span>
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#AAA6A0]">
          <a href="#home" className="hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0">
            Home
          </a>
          <a href="#about" className="hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0">
            About
          </a>
          <a href="#features" className="hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0">
            Features
          </a>
          <a href="#how-it-works" className="hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0">
            How It Works
          </a>
          <a href="#languages" className="hover:text-[#F7F3EA] transition-colors whitespace-nowrap shrink-0">
            Languages
          </a>
        </nav>

        {/* Zone 3: Language selector, Sign In, and Get Started */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              aria-expanded={langMenuOpen}
              aria-label="Choose language"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#F7F3EA] border border-[#D4AF70]/25 hover:border-[#D4AF70]/60 transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#D4AF70]" />
              <span>{selectedLanguage}</span>
            </button>

            {langMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 max-h-72 overflow-y-auto rounded-xl bg-[#171821] border border-[#D4AF70]/25 shadow-2xl p-1.5 z-50"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectLanguage(lang.id);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-left transition-colors ${
                      selectedLanguage === lang.id
                        ? 'bg-[#D4AF70]/20 text-[#F5D78E] font-semibold'
                        : 'text-[#F7F3EA] hover:bg-[#20212B]'
                    }`}
                  >
                    <span>{lang.nativeName}</span>
                    <span className="text-[#AAA6A0]">{lang.englishName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#F7F3EA] hover:text-[#F5D78E] transition-colors whitespace-nowrap shrink-0"
          >
            {userDisplayName ? userDisplayName : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={onStartAssistant}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF70] text-[#08090D] hover:bg-[#F5D78E] transition-colors whitespace-nowrap shrink-0"
          >
            Get Started
          </button>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          className="md:hidden p-2 rounded-lg text-[#F7F3EA] border border-[#D4AF70]/25 hover:border-[#D4AF70]/60"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-2 rounded-2xl bg-[#101117]/95 border border-[#D4AF70]/25 p-5 space-y-4 shadow-2xl">
          <nav className="flex flex-col gap-3 text-sm text-[#F7F3EA]">
            <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              Home
            </a>
            <a href="#about" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              About
            </a>
            <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              Features
            </a>
            <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              How It Works
            </a>
            <a href="#languages" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
              Languages
            </a>
          </nav>

          <div className="pt-3 border-t border-[#D4AF70]/15 flex flex-col gap-2.5">
            <label className="text-xs text-[#AAA6A0]" htmlFor="mobile-nav-lang">
              Language
            </label>
            <select
              id="mobile-nav-lang"
              value={selectedLanguage}
              onChange={(e) => onSelectLanguage(e.target.value as SupportedLanguage)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#171821] border border-[#D4AF70]/25 text-sm text-[#F7F3EA]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.nativeName} ({lang.englishName})
                </option>
              ))}
            </select>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="flex-1 px-4 py-2.5 rounded-lg border border-[#D4AF70]/30 text-sm font-medium text-[#F7F3EA]"
              >
                {userDisplayName || 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartAssistant();
                }}
                className="flex-1 px-4 py-2.5 rounded-lg bg-[#D4AF70] text-[#08090D] text-sm font-semibold"
              >
                Get Started
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
