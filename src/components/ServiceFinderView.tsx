import React, { useState } from 'react';
import { ArrowRight, Compass, Loader2, Search } from 'lucide-react';
import type { SupportedLanguage } from '../utils/languages';
import { normalizeOfficialSources, type OfficialSource } from '../utils/responseParser';
import { MarkdownMessage } from './MarkdownMessage';
import { OfficialSourcesList } from './OfficialSourcesList';

interface ServiceFinderViewProps {
  language: SupportedLanguage;
  getIdToken: () => Promise<string | null>;
  onAskInAssistant: (prompt: string) => void;
}

const CATEGORIES = [
  'All',
  'Scholarships & Education',
  'Welfare Schemes',
  'Civic Grievances',
  'Certificates & Documents',
  'Healthcare & Pensions',
  'Agriculture & Farmers',
];

const STATES = [
  'All India',
  'Tamil Nadu',
  'Maharashtra',
  'Karnataka',
  'Kerala',
  'Andhra Pradesh',
  'Telangana',
  'West Bengal',
  'Gujarat',
  'Punjab',
  'Odisha',
  'Uttar Pradesh',
  'Delhi',
];

const QUICK_SEARCHES = [
  { label: 'National Scholarship Portal', query: 'National Scholarship Portal official application eligibility', category: 'Scholarships & Education' },
  { label: 'CPGRAMS Public Grievance', query: 'CPGRAMS central government public grievance portal', category: 'Civic Grievances' },
  { label: 'Tamil Nadu e-Sevai', query: 'Tamil Nadu e-Sevai income community certificate portal', category: 'Certificates & Documents' },
  { label: 'PM-KISAN & Farmer Support', query: 'PM KISAN Samman Nidhi official status registration', category: 'Agriculture & Farmers' },
];

export function ServiceFinderView({
  language,
  getIdToken,
  onAskInAssistant,
}: ServiceFinderViewProps) {
  const [queryText, setQueryText] = useState('');
  const [category, setCategory] = useState('All');
  const [stateRegion, setStateRegion] = useState('All India');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [sources, setSources] = useState<OfficialSource[]>([]);

  const executeSearch = async (overrideQuery?: string, overrideCategory?: string) => {
    const q = (overrideQuery ?? queryText).trim();
    const cat = overrideCategory ?? category;
    if (q.length < 2) {
      setError('Please enter at least 2 characters to search official government services.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/services/search', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          query: q,
          category: cat,
          state: stateRegion,
          language,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        summary?: string;
        sources?: Array<{ title?: string; url?: string; description?: string }>;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error || 'Could not complete search right now. Please try again.');
        return;
      }

      setSummary(data.summary || '');
      setSources(normalizeOfficialSources(data.sources || []));
    } catch {
      setError('Network error while searching official portals. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSearch();
  };

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#D4AF70]">
          <Compass className="w-4 h-4" />
          <span>Verified Portal Discovery</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-display font-semibold text-[#F7F3EA]">
          Find Official Government Services
        </h2>
        <p className="text-sm text-[#AAA6A0]">
          Search live web records prioritizing official .gov.in and .nic.in portals in {language}.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-5 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#AAA6A0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search schemes, scholarships, certificates, or grievance portals..."
              aria-label="Search government services"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#101117] border border-[#D4AF70]/25 text-sm text-[#F7F3EA] placeholder:text-[#AAA6A0]/60 focus:border-[#D4AF70] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#D4AF70] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? 'Searching...' : 'Search Portals'}
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="service-category" className="block text-[11px] text-[#AAA6A0] mb-1">
              Service Category
            </label>
            <select
              id="service-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#101117] border border-[#D4AF70]/20 text-xs text-[#F7F3EA]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="service-state" className="block text-[11px] text-[#AAA6A0] mb-1">
              Region / State
            </label>
            <select
              id="service-state"
              value={stateRegion}
              onChange={(e) => setStateRegion(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#101117] border border-[#D4AF70]/20 text-xs text-[#F7F3EA]"
            >
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {QUICK_SEARCHES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setQueryText(item.query);
                setCategory(item.category);
                void executeSearch(item.query, item.category);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#101117] border border-[#D4AF70]/20 text-xs text-[#AAA6A0] hover:text-[#F5D78E] hover:border-[#D4AF70]/50 transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div role="alert" className="p-4 rounded-xl bg-[#171821] border border-red-400/40 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading && (
        <div className="p-8 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 flex items-center justify-center gap-3 text-sm text-[#D4AF70]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Searching official portals and synthesizing guidance...</span>
        </div>
      )}

      {!loading && summary && (
        <div className="p-6 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-[#F5D78E]">Verified Search Overview</h3>
            <button
              type="button"
              onClick={() => onAskInAssistant(`Tell me step by step about: ${queryText}`)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF70] hover:text-[#F5D78E]"
            >
              <span>Discuss in Voice Assistant</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <MarkdownMessage content={summary} rtl={language === 'Urdu'} />
          <OfficialSourcesList sources={sources} />
        </div>
      )}
    </div>
  );
}
