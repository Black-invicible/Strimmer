import type { ReactNode } from "react";

const URL_PATTERN = /((?:https?:\/\/|www\.)[^\s<]+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|org|net|io|co|ng|uk|app|dev|site|me|info|biz|edu|gov)(?:\/[^\s<]*)?)/gi;
const TRAILING_PUNCTUATION = /[.,!?;:)}\]]+$/;

export function LinkifiedText({ text, className }: { text: string; className?: string }) {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  URL_PATTERN.lastIndex = 0;

  while ((match = URL_PATTERN.exec(text)) !== null) {
    const raw = match[0];
    const url = raw.replace(TRAILING_PUNCTUATION, "");
    const trailing = raw.slice(url.length);
    if (!url) continue;
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    nodes.push(<a key={`${match.index}-${url}`} className="strimmer-auto-link" href={href} target="_blank" rel="noopener noreferrer">{url}</a>);
    if (trailing) nodes.push(trailing);
    cursor = match.index + raw.length;
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <span className={className}>{nodes}</span>;
}
