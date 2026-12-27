import React from "react";
import { useTranslation } from "react-i18next";
import { Compass, Target, CheckSquare } from "lucide-react";

export default function ChatSkillGapCard({ data }) {
  const { t } = useTranslation();

  if (!data) return null;

  return (
    <div className="mt-2 p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2.5">
      {data.profileAnalysis && (
        <p className="text-[11px] text-gray-700 leading-relaxed">{data.profileAnalysis}</p>
      )}

      {Array.isArray(data.skillGaps) && data.skillGaps.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold text-amber-700 flex items-center gap-1 mb-1">
            <Target className="w-3 h-3" />
            {t("chatbot.skillGaps", "Skill gaps")}
          </p>
          <div className="flex flex-wrap gap-1">
            {data.skillGaps.map((skill, idx) => (
              <span
                key={`${skill}-${idx}`}
                className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(data.recommendedCareerPaths) && data.recommendedCareerPaths.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1 mb-1">
            <Compass className="w-3 h-3" />
            {t("chatbot.careerPaths", "Recommended paths")}
          </p>
          <div className="flex flex-wrap gap-1">
            {data.recommendedCareerPaths.map((path, idx) => (
              <span
                key={`${path}-${idx}`}
                className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px]"
              >
                {path}
              </span>
            ))}
          </div>
        </div>
      )}

      {Array.isArray(data.actionableSteps) && data.actionableSteps.length > 0 && (
        <div>
          <p className="text-[11px] font-semibold text-gray-700 flex items-center gap-1 mb-1">
            <CheckSquare className="w-3 h-3" />
            {t("chatbot.nextSteps", "Next steps")}
          </p>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-gray-600">
            {data.actionableSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
