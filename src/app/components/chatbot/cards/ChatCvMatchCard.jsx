import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2, AlertTriangle, ExternalLink } from "lucide-react";

export default function ChatCvMatchCard({ data }) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (!data) return null;

  const score = Math.max(0, Math.min(100, Math.round(Number(data.score ?? 0))));
  const barColor = score >= 75 ? "bg-emerald-500" : score >= 50 ? "bg-amber-500" : "bg-rose-500";
  const ringColor = score >= 75 ? "text-emerald-700" : score >= 50 ? "text-amber-700" : "text-rose-700";

  return (
    <div className="mt-2 p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-gray-500">{t("chatbot.cvMatchTitle", "AI CV Match")}</p>
          <h4 className="text-xs font-semibold text-gray-900 truncate">{data.jobTitle || `Job #${data.jobId}`}</h4>
        </div>
        <span className={`text-lg font-bold shrink-0 ${ringColor}`}>{score}%</span>
      </div>

      <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${score}%` }} />
      </div>

      {data.analysis && <p className="text-[11px] text-gray-600 leading-relaxed">{data.analysis}</p>}

      {Array.isArray(data.matchedSkills) && data.matchedSkills.length > 0 && (
        <div>
          <p className="text-[11px] font-medium text-emerald-700 flex items-center gap-1 mb-1">
            <CheckCircle2 className="w-3 h-3" />
            {t("chatbot.matchedSkills", "Matched")} ({data.matchedSkills.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {data.matchedSkills.slice(0, 8).map((skill, idx) => (
              <span
                key={`${skill}-${idx}`}
                className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(data.missingRequirements) && data.missingRequirements.length > 0 && (
        <div>
          <p className="text-[11px] font-medium text-rose-700 flex items-center gap-1 mb-1">
            <AlertTriangle className="w-3 h-3" />
            {t("chatbot.missingSkills", "Missing requirements")} ({data.missingRequirements.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {data.missingRequirements.slice(0, 8).map((req, idx) => (
              <span
                key={`${req}-${idx}`}
                className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px]"
              >
                {req}
              </span>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => navigate(`/job?id=${data.jobId}`)}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
      >
        <ExternalLink className="w-3 h-3" />
        {t("chatbot.viewDetail", "View details")}
      </button>
    </div>
  );
}
