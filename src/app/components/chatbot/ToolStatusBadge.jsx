import React, { useState } from "react";
import { Loader2, CheckCircle2, AlertCircle, ChevronDown, ChevronUp, Wrench } from "lucide-react";

export default function ToolStatusBadge({ activeTools = [] }) {
  if (!activeTools.length) return null;

  return (
    <div className="flex flex-col gap-1.5 mb-1.5">
      {activeTools.map((t) => (
        <div
          key={t.tool}
          className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs w-fit"
        >
          <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          <span className="truncate max-w-[260px]">{t.label || t.tool}</span>
        </div>
      ))}
    </div>
  );
}

export function ToolTraceSummary({ toolTraces = [] }) {
  const [expanded, setExpanded] = useState(false);

  if (!Array.isArray(toolTraces) || toolTraces.length === 0) return null;

  return (
    <div className="mt-2 pt-1.5 border-t border-gray-100">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-indigo-600 transition-colors"
      >
        <Wrench className="w-3 h-3" />
        <span>{toolTraces.length} tool(s)</span>
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      {expanded && (
        <div className="mt-1.5 space-y-1">
          {toolTraces.map((trace, idx) => {
            const isOk = trace.status === "success";
            return (
              <div
                key={`${trace.toolName}-${idx}`}
                className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded bg-gray-50 border border-gray-100"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  {isOk ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
                  )}
                  <span className="font-medium text-gray-700 truncate">{trace.toolName}</span>
                </span>
                <span className="text-gray-400 shrink-0">{trace.durationMs ?? 0}ms</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
