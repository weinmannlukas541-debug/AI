import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
}

interface Block {
  type: 'code' | 'text';
  content: string;
  language?: string;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`code-${keyIdx++}`}
          className="rounded-md bg-slate-200/80 dark:bg-white/10 px-1.5 py-0.5 text-[0.86em] font-mono text-slate-900 dark:text-slate-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`bold-${keyIdx++}`} className="font-semibold text-slate-950 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`em-${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHttpUrl(linkMatch[2])) {
        nodes.push(
          <a
            key={`link-${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:opacity-80"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-white/10 bg-slate-900 dark:bg-[#0F1217]">
      <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-xs text-slate-400">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0"
          aria-label="Code kopieren"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Kopiert' : 'Kopieren'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed text-slate-100 font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderTextSegment(text: string, baseKey: number): React.ReactNode[] {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; items: string[] } | null = null;

  const flushList = (keySuffix: number) => {
    if (!listItems) return;
    if (listItems.ordered) {
      elements.push(
        <ol
          key={`ol-${baseKey}-${keySuffix}`}
          className="my-2.5 ml-5 list-decimal space-y-1.5 text-[15px] leading-relaxed"
        >
          {listItems.items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul
          key={`ul-${baseKey}-${keySuffix}`}
          className="my-2.5 ml-5 list-disc space-y-1.5 text-[15px] leading-relaxed"
        >
          {listItems.items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = null;
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);

    if (bulletMatch) {
      if (!listItems || listItems.ordered) {
        flushList(idx);
        listItems = { ordered: false, items: [] };
      }
      listItems.items.push(bulletMatch[1]);
      return;
    }

    if (orderedMatch) {
      if (!listItems || !listItems.ordered) {
        flushList(idx);
        listItems = { ordered: true, items: [] };
      }
      listItems.items.push(orderedMatch[1]);
      return;
    }

    flushList(idx);

    if (!trimmed) {
      return;
    }

    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingClass =
        level === 1
          ? 'mt-4 mb-2 text-lg font-semibold text-slate-950 dark:text-white'
          : level === 2
            ? 'mt-3.5 mb-1.5 text-base font-semibold text-slate-950 dark:text-white'
            : 'mt-3 mb-1 text-[15px] font-semibold text-slate-900 dark:text-slate-100';
      elements.push(
        <p key={`h-${baseKey}-${idx}`} className={headingClass}>
          {renderInline(headingMatch[2])}
        </p>
      );
      return;
    }

    elements.push(
      <p key={`p-${baseKey}-${idx}`} className="my-2 text-[15px] leading-[1.65] first:mt-0 last:mb-0">
        {renderInline(line)}
      </p>
    );
  });

  flushList(lines.length);
  return elements;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  const blocks: Block[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({
        type: 'text',
        content: content.slice(lastIndex, match.index),
      });
    }
    blocks.push({
      type: 'code',
      language: match[1] || undefined,
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    blocks.push({
      type: 'text',
      content: content.slice(lastIndex),
    });
  }

  return (
    <div className="min-w-0 break-words text-slate-800 dark:text-[#E5E7EB]">
      {blocks.map((block, idx) =>
        block.type === 'code' ? (
          <CodeBlock key={idx} code={block.content} language={block.language} />
        ) : (
          <div key={idx}>{renderTextSegment(block.content, idx)}</div>
        )
      )}
    </div>
  );
}
