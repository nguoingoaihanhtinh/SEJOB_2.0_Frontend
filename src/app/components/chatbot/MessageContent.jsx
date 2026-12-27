import React from "react";
import { Link } from "react-router-dom";

const isSafeUrl = (url) => {
  if (!url) return false;
  return url.startsWith("/") || url.startsWith("https://") || url.startsWith("http://");
};

const renderInline = (text, keyPrefix) => {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = String(text).split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-gray-900">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={key} className="px-1 py-0.5 rounded bg-gray-100 text-indigo-700 text-xs font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeUrl(href)) {
        if (href.startsWith("/")) {
          return (
            <Link key={key} to={href} className="text-indigo-600 underline hover:text-indigo-800">
              {label}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 underline hover:text-indigo-800"
          >
            {label}
          </a>
        );
      }
      return <span key={key}>{label}</span>;
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
};

/**
 * Safe, lightweight React Markdown renderer (no dangerouslySetInnerHTML).
 * Supports paragraphs, headings, bullet/numbered lists, bold, inline code, and safe links.
 */
export default function MessageContent({ content }) {
  if (!content) return null;

  const lines = String(content).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let listItems = [];
  let listType = null;

  const flushList = (keySeed) => {
    if (listItems.length === 0) return;
    if (listType === "ol") {
      blocks.push(
        <ol key={`ol-${keySeed}`} className="list-decimal pl-5 space-y-1 text-sm text-gray-800">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `ol-${keySeed}-${i}`)}</li>
          ))}
        </ol>,
      );
    } else {
      blocks.push(
        <ul key={`ul-${keySeed}`} className="list-disc pl-5 space-y-1 text-sm text-gray-800">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `ul-${keySeed}-${i}`)}</li>
          ))}
        </ul>,
      );
    }
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listType && listType !== "ul") flushList(idx);
      listType = "ul";
      listItems.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (listType && listType !== "ol") flushList(idx);
      listType = "ol";
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(idx);

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${idx}`} className="text-sm font-semibold text-gray-900">
          {renderInline(headingMatch[1], `h-${idx}`)}
        </p>,
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap break-words">
        {renderInline(line, `p-${idx}`)}
      </p>,
    );
  });

  flushList(lines.length);

  return <div className="space-y-1.5">{blocks}</div>;
}
