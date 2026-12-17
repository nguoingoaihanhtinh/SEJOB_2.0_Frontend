import { useState } from "react";
import { useDispatch } from "react-redux";
import { useTranslation } from "react-i18next";
import { DatePicker, Input, InputNumber, Modal, Select, notification } from "antd";
import { ApplicationStatus } from "@/lib/enums";
import { bulkUpdateCompanyApplications, updateCompanyApplication } from "@/modules/services/applicationsService";

// Stage changes an employer may make. Mirrors LIST_EMPLOYER_ALLOWED_UPDATE_STATUS in the BE
// (src/types/common.ts); the BE rejects anything else.
export const STAGE_TRANSITIONS = Object.freeze({
  [ApplicationStatus.APPLIED]: [
    ApplicationStatus.VIEWED,
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEW_SCHEDULED,
    ApplicationStatus.OFFERED,
    ApplicationStatus.HIRED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.VIEWED]: [
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.INTERVIEW_SCHEDULED,
    ApplicationStatus.OFFERED,
    ApplicationStatus.HIRED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.SHORTLISTED]: [
    ApplicationStatus.INTERVIEW_SCHEDULED,
    ApplicationStatus.OFFERED,
    ApplicationStatus.HIRED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.INTERVIEW_SCHEDULED]: [
    ApplicationStatus.SHORTLISTED,
    ApplicationStatus.OFFERED,
    ApplicationStatus.HIRED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.OFFERED]: [ApplicationStatus.HIRED, ApplicationStatus.REJECTED],
  [ApplicationStatus.HIRED]: [],
  [ApplicationStatus.REJECTED]: [],
  [ApplicationStatus.CANCELLED]: [],
});

export const getAllowedStages = (fromStage) => STAGE_TRANSITIONS[fromStage] || [];

export const canMoveStage = (fromStage, toStage) => getAllowedStages(fromStage).includes(toStage);

const CURRENCY_OPTIONS = ["VND", "USD", "EUR"].map((c) => ({ value: c, label: c }));

const footerButtons = (t, onCancel, onOk, okDisabled, okKey = "save") => [
  <button
    key="cancel"
    onClick={onCancel}
    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 mr-2 cursor-pointer"
  >
    {t("applicantDetails.button.cancel")}
  </button>,
  <button
    key="ok"
    onClick={onOk}
    disabled={okDisabled}
    className={`px-4 py-2 text-white rounded-lg ${
      okDisabled ? "bg-gray-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 cursor-pointer"
    }`}
  >
    {t(`applicantDetails.button.${okKey}`)}
  </button>,
];

/**
 * Changes an application's stage the way the BE requires:
 * Interview_Scheduled asks for time + location, Offered asks for a salary,
 * Hired / Rejected ask for confirmation. Every other stage is saved at once.
 *
 * Usage: const { requestStageChange, stageModals, isUpdating } = useStageChange();
 *        requestStageChange(applicationId, targetStage);       // one application
 *        requestStageChange([id1, id2, ...], targetStage);     // several (PATCH .../company/bulk-status)
 *        ...  render {stageModals}
 */
export default function useStageChange({ onSuccess, onError } = {}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  // { id, stage } of the change waiting for extra input (id may be an array); null when no modal is open.
  const [pending, setPending] = useState(null);
  const [updatingIds, setUpdatingIds] = useState(() => new Set());
  const isUpdating = (id) => updatingIds.has(id);
  const [interviewTime, setInterviewTime] = useState(null);
  const [interviewLocation, setInterviewLocation] = useState("");
  const [salaryAmount, setSalaryAmount] = useState(null);
  const [salaryCurrency, setSalaryCurrency] = useState("VND");

  const closeModals = () => {
    setPending(null);
    setInterviewTime(null);
    setInterviewLocation("");
    setSalaryAmount(null);
    setSalaryCurrency("VND");
  };

  const saveBulk = async (ids, stage, extra) => {
    setUpdatingIds(new Set(ids));
    try {
      const result = await dispatch(bulkUpdateCompanyApplications({ ids, data: { status: stage, ...extra } })).unwrap();
      const { updated = [], failed = [] } = result?.data || {};
      if (updated.length) {
        notification.success({
          message: t("applicantList.pipeline.bulkMoved", { count: updated.length, stage: t(`applicantList.table.stages.${stage}`) }),
          placement: "topRight",
        });
      }
      if (failed.length) {
        notification.warning({
          message: t("applicantList.pipeline.bulkFailed", { count: failed.length }),
          description: [...new Set(failed.map((f) => f.reason))].slice(0, 3).join(" · "),
          placement: "topRight",
        });
      }
      onSuccess?.(result?.data, stage);
      return failed.length === 0;
    } catch (error) {
      const description = typeof error === "string" ? error : error?.message;
      notification.error({ message: t("applicantDetails.stageUpdateFailed"), description, placement: "topRight" });
      onError?.(error, stage);
      return false;
    } finally {
      setUpdatingIds(new Set());
    }
  };

  const saveStage = async (id, stage, extra = {}) => {
    if (Array.isArray(id)) return saveBulk(id, stage, extra);
    setUpdatingIds(new Set([id]));
    try {
      const result = await dispatch(updateCompanyApplication({ id, data: { status: stage, ...extra } })).unwrap();
      notification.success({
        message: t("applicantDetails.stageUpdated"),
        description: t("applicantDetails.stageUpdatedDesc"),
        placement: "topRight",
      });
      onSuccess?.(result?.data, stage);
      return true;
    } catch (error) {
      const description = typeof error === "string" ? error : error?.message;
      notification.error({ message: t("applicantDetails.stageUpdateFailed"), description, placement: "topRight" });
      onError?.(error, stage);
      return false;
    } finally {
      setUpdatingIds(new Set());
    }
  };

  const requestStageChange = (id, stage) => {
    if (Array.isArray(id) && id.length === 0) return;
    if (
      stage === ApplicationStatus.INTERVIEW_SCHEDULED ||
      stage === ApplicationStatus.OFFERED ||
      stage === ApplicationStatus.HIRED ||
      stage === ApplicationStatus.REJECTED
    ) {
      setPending({ id, stage });
      return;
    }
    saveStage(id, stage);
  };

  const submitPending = async (extra = {}) => {
    if (!pending) return;
    const { id, stage } = pending;
    closeModals();
    await saveStage(id, stage, extra);
  };

  const submitInterview = () =>
    submitPending({ interview_time: interviewTime.toISOString(), interview_location: interviewLocation.trim() });

  const submitOffer = () => submitPending({ offered_salary: `${salaryAmount} ${salaryCurrency}` });

  const interviewInvalid = !interviewTime || !interviewLocation.trim();
  const offerInvalid = salaryAmount === null || salaryAmount === undefined || salaryAmount === "";

  const stageModals = (
    <>
      <Modal
        title={t("applicantDetails.modal.confirmTitle")}
        open={pending?.stage === ApplicationStatus.HIRED || pending?.stage === ApplicationStatus.REJECTED}
        onCancel={closeModals}
        centered
        footer={footerButtons(t, closeModals, () => submitPending(), false, "confirm")}
      >
        <p className="text-gray-700">{t("applicantDetails.modal.confirmMessage")}</p>
      </Modal>

      <Modal
        title={t("applicantDetails.modal.scheduleInterview.title")}
        open={pending?.stage === ApplicationStatus.INTERVIEW_SCHEDULED}
        onCancel={closeModals}
        centered
        footer={footerButtons(t, closeModals, submitInterview, interviewInvalid)}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t("applicantDetails.modal.scheduleInterview.selectDateTime")}
            </label>
            <DatePicker
              showTime
              value={interviewTime}
              onChange={setInterviewTime}
              className="w-full"
              size="large"
              format="DD/MM/YYYY HH:mm"
              placeholder={t("applicantDetails.modal.scheduleInterview.dateTimePlaceholder")}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t("applicantDetails.modal.scheduleInterview.enterLocation")}
            </label>
            <Input
              value={interviewLocation}
              onChange={(e) => setInterviewLocation(e.target.value)}
              placeholder={t("applicantDetails.modal.scheduleInterview.locationPlaceholder")}
              size="large"
            />
          </div>
        </div>
      </Modal>

      <Modal
        title={t("applicantDetails.modal.offeredSalary.title")}
        open={pending?.stage === ApplicationStatus.OFFERED}
        onCancel={closeModals}
        centered
        footer={footerButtons(t, closeModals, submitOffer, offerInvalid)}
      >
        <label className="block text-sm font-medium text-gray-700 mb-2">
          {t("applicantDetails.modal.offeredSalary.enterSalary")}
        </label>
        <div className="flex gap-2">
          <InputNumber
            value={salaryAmount}
            onChange={setSalaryAmount}
            placeholder={t("applicantDetails.modal.offeredSalary.salaryPlaceholder")}
            className="flex-1"
            size="large"
            min={0}
            formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
            parser={(value) => value.replace(/\$\s?|(,*)/g, "")}
          />
          <Select
            value={salaryCurrency}
            onChange={setSalaryCurrency}
            options={CURRENCY_OPTIONS}
            size="large"
            className="w-24"
          />
        </div>
      </Modal>
    </>
  );

  return { requestStageChange, stageModals, isUpdating };
}
