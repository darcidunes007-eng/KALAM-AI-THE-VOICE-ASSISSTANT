import { useState } from 'react';
import { Check, Copy, Download, FileText } from 'lucide-react';

export function DraftLetterCard({ initialDraft }: { initialDraft: string }) {
  const [draft, setDraft] = useState(initialDraft);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([draft], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kalam-ai-draft-letter.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mt-4 rounded-xl bg-[#101117] border border-[#D4AF70]/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#D4AF70]" />
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#F5D78E]">
            Editable Draft Letter
          </h4>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171821] border border-[#D4AF70]/25 text-xs text-[#F7F3EA] hover:border-[#D4AF70]/60 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#F5D78E]" /> : <Copy className="w-3.5 h-3.5 text-[#D4AF70]" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171821] border border-[#D4AF70]/25 text-xs text-[#F7F3EA] hover:border-[#D4AF70]/60 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#D4AF70]" />
            <span>Download</span>
          </button>
        </div>
      </div>

      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        aria-label="Editable draft complaint or follow-up letter"
        rows={8}
        className="w-full p-3 rounded-lg bg-[#08090D] border border-[#D4AF70]/20 text-xs sm:text-sm text-[#F7F3EA] leading-relaxed focus:border-[#D4AF70] focus:outline-none font-sans"
      />

      <p className="text-[11px] text-[#AAA6A0]">
        Review and fill in your personal details before submitting. KALAM AI prepares drafts for you and never submits complaints automatically.
      </p>
    </div>
  );
}
