import { ExternalLink, ShieldCheck } from 'lucide-react';
import type { OfficialSource } from '../utils/responseParser';

export function OfficialSourcesList({ sources }: { sources: OfficialSource[] }) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="pt-4 border-t border-[#D4AF70]/15 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold tracking-wide uppercase text-[#D4AF70]">
          Official Websites & Verified Search References
        </h4>
        <span className="text-[11px] text-[#AAA6A0] font-mono-tabular">
          {sources.length} {sources.length === 1 ? 'source' : 'sources'}
        </span>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {sources.map((source) => (
          <article
            key={source.url}
            className="p-4 rounded-xl bg-[#101117] border border-[#D4AF70]/20 hover:border-[#D4AF70]/50 transition-colors flex flex-col justify-between gap-2.5"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-tabular text-[#AAA6A0] truncate">
                  {source.domain}
                </span>
                {source.isVerifiedGov && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D4AF70] shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Official Portal</span>
                  </span>
                )}
              </div>

              <h5 className="text-sm font-semibold text-[#F7F3EA] line-clamp-2">
                {source.title}
              </h5>

              <p className="text-xs text-[#AAA6A0] leading-relaxed">
                {source.description}
              </p>

              <p className="text-[11px] text-[#B89558] leading-snug">
                {source.relevance}
              </p>
            </div>

            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2 pt-1"
            >
              <span className="truncate">Open {source.domain}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}
