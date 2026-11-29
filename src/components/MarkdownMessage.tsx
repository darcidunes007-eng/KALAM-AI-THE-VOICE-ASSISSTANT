import React from 'react';
import { sanitizeExternalUrl } from '../utils/responseParser';

interface MarkdownMessageProps {
  content: string;
  rtl?: boolean;
}

function renderInlineTokens(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Match markdown links [label](url) or bold **text**
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const safeUrl = sanitizeExternalUrl(linkMatch[2]);
        if (safeUrl) {
          nodes.push(
            <a
              key={`lnk-${match.index}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 hover:text-sky-300 underline underline-offset-2 break-all"
            >
              {linkMatch[1]}
            </a>,
          );
        } else {
          nodes.push(linkMatch[1]);
        }
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${match.index}`} className="font-semibold text-[#F7F3EA]">
          {token.slice(2, -2)}
        </strong>,
      );
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

export function MarkdownMessage({ content, rtl = false }: MarkdownMessageProps) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? 'ol' : 'ul';
    elements.push(
      <Tag
        key={`${keyPrefix}-list`}
        className={`space-y-1.5 pl-5 text-sm leading-relaxed text-[#E7E2D8] ${
          isOrdered ? 'list-decimal' : 'list-disc'
        }`}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="pl-1">
            {renderInlineTokens(item.text)}
          </li>
        ))}
      </Tag>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${idx}`);
      return;
    }

    if (/^[-*_]{3,}$/.test(line)) {
      flushList(`hr-${idx}`);
      elements.push(<hr key={`hr-${idx}`} className="border-[#D4AF70]/15 my-2" />);
      return;
    }

    if (line.startsWith('### ')) {
      flushList(`h3-${idx}`);
      elements.push(
        <h4 key={`h3-${idx}`} className="text-sm font-semibold text-[#F5D78E] pt-2">
          {renderInlineTokens(line.slice(4))}
        </h4>,
      );
      return;
    }

    if (line.startsWith('## ') || line.startsWith('# ')) {
      flushList(`h2-${idx}`);
      const headingText = line.replace(/^#{1,3}\s+/, '');
      elements.push(
        <h3 key={`h2-${idx}`} className="text-base font-semibold text-[#F5D78E] pt-2 border-b border-[#D4AF70]/15 pb-1">
          {renderInlineTokens(headingText)}
        </h3>,
      );
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) {
        flushList(`switch-${idx}`);
      }
      listItems.push({ ordered: true, text: orderedMatch[1] });
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) {
        flushList(`switch-${idx}`);
      }
      listItems.push({ ordered: false, text: bulletMatch[1] });
      return;
    }

    flushList(`p-${idx}`);
    elements.push(
      <p key={`p-${idx}`} className="text-sm leading-relaxed text-[#E7E2D8]">
        {renderInlineTokens(line)}
      </p>,
    );
  });

  flushList('end');

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="space-y-3">
      {elements}
    </div>
  );
}
