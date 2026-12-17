import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Avatar } from "@mui/material";
import { notification } from "antd";
import { GripVertical } from "lucide-react";
import useStageChange, { canMoveStage } from "@/hooks/useStageChange";

const getFullName = (applicant) => applicant.full_name || applicant.student?.full_name || "";

const getInitials = (name) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .substring(0, 2) || "NA";

const scoreClass = (score) =>
  score >= 80 ? "text-emerald-600" : score >= 55 ? "text-blue-600" : score >= 35 ? "text-orange-600" : "text-red-600";

function CardBody({ applicant }) {
  const fullName = getFullName(applicant) || "N/A";
  const avatar = applicant.avatar || applicant.student?.avatar || applicant.student?.users?.avatar || "";
  const score = applicant.cv_score;

  return (
    <div className="flex items-start gap-2">
      <GripVertical className="mt-1 w-4 h-4 shrink-0 text-gray-300" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <Avatar src={avatar} sx={{ width: 28, height: 28, bgcolor: "primary.main", fontSize: "0.7rem" }}>
            {getInitials(fullName)}
          </Avatar>
          <span className="font-medium text-gray-900 text-sm truncate">{fullName}</span>
        </div>
        <p className="text-xs text-gray-500 truncate">{applicant.job?.title || applicant.job_role || "N/A"}</p>
        <div className="flex items-center justify-between mt-2 text-xs">
          <span className="text-gray-400">
            {applicant.created_at ? new Date(applicant.created_at).toLocaleDateString("en-GB") : ""}
          </span>
          {score !== null && score !== undefined && (
            <span className={`font-semibold ${scoreClass(score)}`}>{score}%</span>
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanCard({ applicant, onOpen, isUpdating }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: applicant.id,
    data: { status: applicant.status },
    disabled: isUpdating,
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(applicant)}
      className={`p-3 bg-white border rounded-lg hover:border-blue-300 hover:shadow-sm cursor-grab active:cursor-grabbing touch-none transition ${
        isDragging ? "opacity-30" : ""
      } ${isUpdating ? "opacity-50 pointer-events-none animate-pulse" : ""}`}
    >
      <CardBody applicant={applicant} />
    </div>
  );
}

function KanbanColumn({ stage, applicants, draggingFrom, children }) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  // While dragging, show which columns accept the card.
  const isSource = draggingFrom === stage;
  const isAllowed = draggingFrom && !isSource && canMoveStage(draggingFrom, stage);
  const isBlocked = draggingFrom && !isSource && !isAllowed;

  return (
    <div
      ref={setNodeRef}
      className={`rounded-lg p-3 min-w-64 w-64 shrink-0 flex flex-col max-h-[70vh] border-2 transition-colors ${
        isOver && isAllowed
          ? "bg-blue-50 border-blue-400"
          : isAllowed
            ? "bg-white border-dashed border-blue-200"
            : isBlocked
              ? "bg-gray-100 border-transparent opacity-50"
              : "bg-gray-100/70 border-transparent"
      }`}
    >
      <h4 className="font-semibold text-gray-800 mb-3 flex items-center justify-between gap-2 px-1">
        <span className="truncate">{t(`applicantList.table.stages.${stage}`)}</span>
        <span className="text-xs font-medium text-gray-500 bg-white rounded-full px-2 py-0.5 border">
          {applicants.length}
        </span>
      </h4>
      <div className="space-y-2 overflow-y-auto flex-1 pr-1">
        {children}
        {applicants.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-6">{t("applicantList.pipeline.emptyColumn")}</p>
        )}
      </div>
    </div>
  );
}

/**
 * Drag-and-drop board of applications by stage.
 * Dropping a card asks the BE to change its stage; stages that need data (interview, offer)
 * or confirmation (hired, rejected) open the same modals as the applicant details page.
 */
export default function ApplicantKanban({ stages, applicants, onOpen }) {
  const { t } = useTranslation();
  const [activeApplicant, setActiveApplicant] = useState(null);
  const { requestStageChange, stageModals, updatingId } = useStageChange();
  // Dropping a card back where it started fires a click; ignore clicks right after a drag.
  const lastDragEndAt = useRef(0);

  const handleOpen = (applicant) => {
    if (Date.now() - lastDragEndAt.current < 250) return;
    onOpen(applicant);
  };

  const sensors = useSensors(
    // A small distance keeps a plain click working as "open application".
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const columns = useMemo(
    () => stages.map((stage) => ({ stage, list: applicants.filter((a) => a.status === stage) })),
    [stages, applicants],
  );

  const handleDragStart = ({ active }) => {
    setActiveApplicant(applicants.find((a) => a.id === active.id) || null);
  };

  const handleDragEnd = ({ active, over }) => {
    setActiveApplicant(null);
    lastDragEndAt.current = Date.now();
    if (!over) return;

    const fromStage = active.data.current?.status;
    const toStage = over.id;
    if (!fromStage || fromStage === toStage) return;

    if (!canMoveStage(fromStage, toStage)) {
      notification.warning({
        message: t("applicantList.pipeline.moveNotAllowed"),
        description: t("applicantList.pipeline.moveNotAllowedDesc", {
          from: t(`applicantList.table.stages.${fromStage}`),
          to: t(`applicantList.table.stages.${toStage}`),
        }),
        placement: "topRight",
      });
      return;
    }

    requestStageChange(active.id, toStage);
  };

  return (
    <>
      <p className="text-sm text-gray-500">{t("applicantList.pipeline.hint")}</p>
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveApplicant(null);
          lastDragEndAt.current = Date.now();
        }}
      >
        <div className="flex gap-3 overflow-x-auto pb-3">
          {columns.map(({ stage, list }) => (
            <KanbanColumn key={stage} stage={stage} applicants={list} draggingFrom={activeApplicant?.status}>
              {list.map((applicant) => (
                <KanbanCard
                  key={applicant.id}
                  applicant={applicant}
                  onOpen={handleOpen}
                  isUpdating={updatingId === applicant.id}
                />
              ))}
            </KanbanColumn>
          ))}
        </div>

        <DragOverlay>
          {activeApplicant ? (
            <div className="p-3 bg-white border border-blue-400 rounded-lg shadow-lg w-60 rotate-2">
              <CardBody applicant={activeApplicant} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {stageModals}
    </>
  );
}
