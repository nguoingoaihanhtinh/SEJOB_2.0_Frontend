import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Briefcase, ExternalLink } from "lucide-react";

const STATUS_STYLES = {
  Applied: "bg-blue-50 text-blue-700 border-blue-200",
  Viewed: "bg-sky-50 text-sky-700 border-sky-200",
  Shortlisted: "bg-amber-50 text-amber-700 border-amber-200",
  Interview_Scheduled: "bg-purple-50 text-purple-700 border-purple-200",
  Offered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Hired: "bg-green-100 text-green-800 border-green-300",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  Cancelled: "bg-gray-100 text-gray-600 border-gray-200",
};

export default function ChatApplicationList({ title, items = [] }) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (!items.length) return null;

  return (
    <div className="mt-2 space-y-2">
      {title && <p className="text-xs font-semibold text-gray-600">{title}</p>}
      <div className="space-y-1.5">
        {items.map((app) => {
          const badgeClass = STATUS_STYLES[app.status] || "bg-gray-50 text-gray-700 border-gray-200";
          return (
            <div
              key={app.id}
              className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-900 truncate flex items-center gap-1">
                  <Briefcase className="w-3 h-3 text-gray-400 shrink-0" />
                  <span className="truncate">{app.jobTitle}</span>
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                  {app.companyName || `Job #${app.jobId}`}
                  {typeof app.cvScore === "number" ? ` • AI: ${app.cvScore}%` : ""}
                </p>
              </div>
              <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border ${badgeClass}`}>
                {String(app.status).replace(/_/g, " ")}
              </span>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => navigate("/profile/my-jobs")}
        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800"
      >
        <ExternalLink className="w-3 h-3" />
        {t("chatbot.viewMyJobs", "Go to My Jobs")}
      </button>
    </div>
  );
}
