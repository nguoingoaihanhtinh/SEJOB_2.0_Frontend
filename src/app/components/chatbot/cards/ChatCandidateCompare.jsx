import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ExternalLink } from "lucide-react";

const BREAKDOWN_LABELS = {
  technical_skills: "Tech",
  academic: "Major",
  projects: "Projects",
  certifications: "Certs",
  experience: "Exp",
};

export default function ChatCandidateCompare({ jobTitle, items = [] }) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  if (!items.length) return null;

  return (
    <div className="mt-2 space-y-1.5">
      {jobTitle && <p className="text-xs font-semibold text-gray-600">{jobTitle}</p>}
      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-[11px] border-collapse min-w-[320px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-left">
              <th className="p-2 font-semibold text-gray-600">{t("chatbot.candidate", "Candidate")}</th>
              <th className="p-2 font-semibold text-gray-600 text-center">AI</th>
              <th className="p-2 font-semibold text-gray-600">{t("chatbot.status", "Status")}</th>
              <th className="p-2 font-semibold text-gray-600">{t("chatbot.highlights", "Breakdown")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((c) => (
              <tr key={c.applicationId} className="hover:bg-gray-50">
                <td className="p-2 align-top">
                  <button
                    type="button"
                    onClick={() => navigate(`/applicants/${c.applicationId}`)}
                    className="font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 text-left"
                  >
                    <span>{c.fullName}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </button>
                  {Array.isArray(c.matchedSkills) && c.matchedSkills.length > 0 && (
                    <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">
                      + {c.matchedSkills.slice(0, 4).join(", ")}
                    </p>
                  )}
                </td>
                <td className="p-2 text-center align-top font-bold text-gray-900">
                  {typeof c.cvScore === "number" ? `${c.cvScore}%` : "—"}
                </td>
                <td className="p-2 align-top text-gray-600 whitespace-nowrap">
                  {String(c.status).replace(/_/g, " ")}
                </td>
                <td className="p-2 align-top">
                  {c.breakdownSummary ? (
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(c.breakdownSummary).map(([k, v]) => (
                        <span key={k} className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px]">
                          {BREAKDOWN_LABELS[k] || k}: {v.score}/{v.max}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
