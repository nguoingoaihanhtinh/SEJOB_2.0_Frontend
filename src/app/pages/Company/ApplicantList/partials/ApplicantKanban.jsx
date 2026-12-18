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
import { Checkbox, Select, notification } from "antd";
import { GripVertical, StickyNote } from "lucide-react";
import useStageChange, { canMoveStage } from "@/hooks/useStageChange";

// Same limit as PATCH /api/applications/company/bulk-status.
const MAX_BULK = 50;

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

// Keeps the checkbox from starting a drag or opening the application.
const stop = (e) => e.stopPropagation();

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
        {applicant.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {applicant.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="text-[11px] bg-gray-100 text-gray-700 rounded px-1.5 py-0.5">
                {tag}
              </span>
            ))}
            {applicant.tags.length > 3 && <span className="text-[11px] text-gray-400">+{applicant.tags.length - 3}</span>}
          </div>
        )}
        <div className="flex items-center justify-between mt-2 text-xs">
          <span className="text-gray-400 flex items-center gap-2">
            {applicant.created_at ? new Date(applicant.created_at).toLocaleDateString("en-GB") : ""}
            {applicant.notes_count > 0 && (
              <span className="flex items-center gap-0.5 text-gray-500" title={`${applicant.notes_count}`}>
                <StickyNote className="w-3 h-3" aria-hidden="true" />
                {applicant.notes_count}
              </span>
            )}
          </span>
          {score !== null && score !== undefined && (
            <span className={`font-semibold ${scoreClass(score)}`}>{score}%</span>
          )}
        </div>
      </div>
    </div>
  );
}

function KanbanCard({ applicant, onOpen, isUpdating, isSelected, onToggleSelect }) {
  const { t } = useTranslation();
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
      className={`relative p-3 bg-white border rounded-lg hover:border-blue-300 hover:shadow-sm cursor-grab active:cursor-grabbing touch-none transition ${
        isSelected ? "border-blue-500 ring-2 ring-blue-200" : ""
      } ${isDragging ? "opacity-30" : ""} ${isUpdating ? "opacity-50 pointer-events-none animate-pulse" : ""}`}
    >
      <span className="absolute top-2 right-2" onPointerDown={stop} onClick={stop} onKeyDown={stop}>
        <Checkbox
          checked={isSelected}
          onChange={() => onToggleSelect(applicant.id)}
          aria-label={t("applicantList.pipeline.selectCard", { name: getFullName(applicant) })}
        />
      </span>
      <CardBody applicant={applicant} />
    </div>
  );
}

function KanbanColumn({ stage, applicants, dropState, selectedIds, onToggleColumn, children }) {
  const { t } = useTranslation();
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  // dropState while dragging: "source" | "allowed" | "blocked"; null when nothing is being dragged.
  const isAllowed = dropState === "allowed";
  const isBlocked = dropState === "blocked";

  const selectedInColumn = applicants.filter((a) => selectedIds.has(a.id)).length;
  const allSelected = applicants.length > 0 && selectedInColumn === applicants.length;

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
        <span className="flex items-center gap-2 min-w-0">
          {applicants.length > 0 && (
            <Checkbox
              checked={allSelected}
              indeterminate={selectedInColumn > 0 && !allSelected}
              onChange={() => onToggleColumn(applicants, !allSelected)}
              aria-label={t("applicantList.pipeline.selectColumn", { stage: t(`applicantList.table.stages.${stage}`) })}
            />
          )}
          <span className="truncate">{t(`applicantList.table.stages.${stage}`)}</span>
        </span>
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
 * Cards can be multi-selected (checkboxes): dragging a selected card, or the toolbar, moves the whole selection
 * with one bulk request.
 */
export default function ApplicantKanban({ stages, applicants, onOpen }) {
  const { t } = useTranslation();
  const [activeApplicant, setActiveApplicant] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [toolbarStage, setToolbarStage] = useState(null);
  const { requestStageChange, stageModals, isUpdating } = useStageChange({
    onSuccess: () => {
      setSelectedIds(new Set());
      setToolbarStage(null);
    },
  });
  // Dropping a card back where it started fires a click; ignore clicks right after a drag.
  const lastDragEndAt = useRef(0);

  const statusById = useMemo(() => new Map(applicants.map((a) => [a.id, a.status])), [applicants]);

  // Ignore selected ids that are no longer on the board (filtered out, reloaded).
  const selection = useMemo(
    () => new Set([...selectedIds].filter((id) => statusById.has(id))),
    [selectedIds, statusById],
  );

  const handleOpen = (applicant) => {
    if (Date.now() - lastDragEndAt.current < 250) return;
    onOpen(applicant);
  };

  const toggleSelect = (id) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleColumn = (columnApplicants, select) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      columnApplicants.forEach((a) => (select ? next.add(a.id) : next.delete(a.id)));
      return next;
    });

  const sensors = useSensors(
    // A small distance keeps a plain click working as "open application".
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const columns = useMemo(
    () => stages.map((stage) => ({ stage, list: applicants.filter((a) => a.status === stage) })),
    [stages, applicants],
  );

  // Cards that move together: the whole selection when a selected card is dragged, else just that card.
  const draggedIds = useMemo(() => {
    if (!activeApplicant) return [];
    return selection.has(activeApplicant.id) && selection.size > 1 ? [...selection] : [activeApplicant.id];
  }, [activeApplicant, selection]);

  const canAnyMoveTo = (ids, stage) => ids.some((id) => canMoveStage(statusById.get(id), stage));

  const dropStateFor = (stage) => {
    if (!activeApplicant) return null;
    if (draggedIds.every((id) => statusById.get(id) === stage)) return "source";
    return canAnyMoveTo(draggedIds, stage) ? "allowed" : "blocked";
  };

  // Stages the toolbar offers: those at least one selected card may move to.
  const toolbarOptions = useMemo(
    () =>
      stages
        .filter((stage) => canAnyMoveTo([...selection], stage))
        .map((stage) => ({ value: stage, label: t(`applicantList.table.stages.${stage}`) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stages, selection, statusById, t],
  );

  const moveMany = (ids, toStage) => {
    const movable = ids.filter((id) => canMoveStage(statusById.get(id), toStage));
    const skipped = ids.length - movable.length;
    const stageLabel = t(`applicantList.table.stages.${toStage}`);

    if (movable.length === 0) {
      notification.warning({
        message: t("applicantList.pipeline.moveNotAllowed"),
        description: t("applicantList.pipeline.bulkNoneMovable", { stage: stageLabel }),
        placement: "topRight",
      });
      return;
    }
    if (movable.length > MAX_BULK) {
      notification.warning({ message: t("applicantList.pipeline.bulkLimit", { max: MAX_BULK }), placement: "topRight" });
      return;
    }
    if (skipped > 0) {
      notification.info({
        message: t("applicantList.pipeline.bulkSkipped", { count: skipped, stage: stageLabel }),
        placement: "topRight",
      });
    }
    requestStageChange(movable.length === 1 ? movable[0] : movable, toStage);
  };

  const handleDragStart = ({ active }) => {
    setActiveApplicant(applicants.find((a) => a.id === active.id) || null);
  };

  const handleDragEnd = ({ active, over }) => {
    const ids = draggedIds;
    setActiveApplicant(null);
    lastDragEndAt.current = Date.now();
    if (!over) return;

    const toStage = over.id;

    if (ids.length > 1) {
      moveMany(ids, toStage);
      return;
    }

    const fromStage = active.data.current?.status;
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

      {selection.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2">
          <span className="text-sm font-medium text-blue-800">
            {t("applicantList.pipeline.selectedCount", { count: selection.size })}
          </span>
          <Select
            value={toolbarStage}
            onChange={setToolbarStage}
            options={toolbarOptions}
            placeholder={t("applicantList.pipeline.moveTo")}
            className="min-w-48"
            notFoundContent={t("applicantList.pipeline.noCommonStage")}
          />
          <button
            onClick={() => toolbarStage && moveMany([...selection], toolbarStage)}
            disabled={!toolbarStage}
            className={`px-4 py-1.5 rounded-lg text-sm text-white ${
              toolbarStage ? "bg-blue-600 hover:bg-blue-700 cursor-pointer" : "bg-gray-400 cursor-not-allowed"
            }`}
          >
            {t("applicantList.pipeline.move")}
          </button>
          <button
            onClick={() => {
              setSelectedIds(new Set());
              setToolbarStage(null);
            }}
            className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 cursor-pointer"
          >
            {t("applicantList.pipeline.clearSelection")}
          </button>
        </div>
      )}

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
            <KanbanColumn
              key={stage}
              stage={stage}
              applicants={list}
              dropState={dropStateFor(stage)}
              selectedIds={selection}
              onToggleColumn={toggleColumn}
            >
              {list.map((applicant) => (
                <KanbanCard
                  key={applicant.id}
                  applicant={applicant}
                  onOpen={handleOpen}
                  isUpdating={isUpdating(applicant.id)}
                  isSelected={selection.has(applicant.id)}
                  onToggleSelect={toggleSelect}
                />
              ))}
            </KanbanColumn>
          ))}
        </div>

        <DragOverlay>
          {activeApplicant ? (
            <div className="relative p-3 bg-white border border-blue-400 rounded-lg shadow-lg w-60 rotate-2">
              {draggedIds.length > 1 && (
                <span className="absolute -top-2 -right-2 bg-blue-600 text-white text-xs font-semibold rounded-full px-2 py-0.5">
                  {draggedIds.length}
                </span>
              )}
              <CardBody applicant={activeApplicant} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {stageModals}
    </>
  );
}
