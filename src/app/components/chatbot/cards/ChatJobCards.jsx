import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, MapPin, Banknote, Calendar, Sparkles, ExternalLink } from "lucide-react";

export default function ChatJobCards({ title, items = [], userRole, onAnalyzeJob }) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (!items.length) return null;

  return (
    <div className="mt-2 space-y-2">
      {title && <p className="text-xs font-semibold text-gray-600">{title}</p>}
      <div className="space-y-2">
        {items.map((job) => (
          <div
            key={job.id}
            className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 hover:border-indigo-300 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-gray-900 line-clamp-2">{job.title}</h4>
                {job.companyName && (
                  <p className="text-[11px] text-gray-600 flex items-center gap-1 mt-0.5 truncate">
                    <Building2 className="w-3 h-3 shrink-0 text-gray-400" />
                    <span className="truncate">{job.companyName}</span>
                  </p>
                )}
              </div>
              {typeof job.matchPercentage === "number" && (
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {Math.round(job.matchPercentage)}%
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] text-gray-500">
              {job.salaryText && (
                <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                  <Banknote className="w-3 h-3" />
                  {job.salaryText}
                </span>
              )}
              {job.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {job.location}
                </span>
              )}
              {job.deadline && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {String(job.deadline).slice(0, 10)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() =>
                  navigate(userRole === "Admin" ? `/job/${job.id}` : `/job?id=${job.id}`)
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-[11px] font-medium text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                {t("chatbot.viewDetail", "View details")}
              </button>
              {userRole === "Student" && onAnalyzeJob && (
                <button
                  type="button"
                  onClick={() => onAnalyzeJob(job.id, job.title)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  {t("chatbot.analyzeWithCv", "Match my CV")}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
