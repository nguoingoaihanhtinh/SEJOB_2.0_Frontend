import React from "react";
import ChatJobCards from "./ChatJobCards";
import ChatApplicationList from "./ChatApplicationList";
import ChatCvMatchCard from "./ChatCvMatchCard";
import ChatCandidateCompare from "./ChatCandidateCompare";
import ChatSkillGapCard from "./ChatSkillGapCard";

export default function ChatRichBlocks({ blocks = [], userRole, onAnalyzeJob }) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null;

  return (
    <div className="space-y-2">
      {blocks.map((block, idx) => {
        if (!block?.type) return null;
        const key = `${block.type}-${idx}`;
        switch (block.type) {
          case "job_cards":
            return (
              <ChatJobCards
                key={key}
                title={block.title}
                items={block.items}
                userRole={userRole}
                onAnalyzeJob={onAnalyzeJob}
              />
            );
          case "application_list":
            return <ChatApplicationList key={key} title={block.title} items={block.items} />;
          case "cv_match_card":
            return <ChatCvMatchCard key={key} data={block.data} />;
          case "candidate_comparison":
            return <ChatCandidateCompare key={key} jobTitle={block.jobTitle} items={block.items} />;
          case "skill_gap_card":
            return <ChatSkillGapCard key={key} data={block.data} />;
          default:
            return null;
        }
      })}
    </div>
  );
}
