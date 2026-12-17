import { Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ApplicationStatus } from "../../../../../lib/enums";
import { Modal, Select } from "antd";
import { useState, useMemo } from "react";
import useStageChange, { getAllowedStages } from "../../../../../hooks/useStageChange";

export default function ChangeStageButton({ currentStage, id }) {
    const { t } = useTranslation();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedStage, setSelectedStage] = useState(currentStage);
    // Interview / offer / confirm modals and the save call are shared with the Kanban board.
    const { requestStageChange, stageModals } = useStageChange();

    // The BE also allows Applied -> Viewed, but these buttons never offered it; keep the same actions as before.
    const availableStages = useMemo(
        () => getAllowedStages(currentStage).filter((stage) => stage !== ApplicationStatus.VIEWED),
        [currentStage]
    );

    const stageOptions = useMemo(() => {
        return availableStages.map(stage => ({
            value: stage,
            label: t(`applicantDetails.stages.${stage}`)
        }));
    }, [availableStages, t]);

    const showModal = () => {
        setSelectedStage(availableStages[0] || null);
        setIsModalOpen(true);
    };

    const handleCancel = () => {
        setIsModalOpen(false);
        setSelectedStage(currentStage);
    };

    const handleUpdate = (stage) => {
        const targetStage = stage || selectedStage;
        setIsModalOpen(false);
        if (targetStage) requestStageChange(id, targetStage);
    };

    // Render buttons based on current stage
    const renderButtons = () => {
        if (currentStage === ApplicationStatus.HIRED
            || currentStage === ApplicationStatus.REJECTED
            || currentStage === ApplicationStatus.CANCELLED) {
            return (
                <button
                    disabled
                    className="w-full px-2 py-3 bg-gray-100 text-gray-500 rounded-lg font-medium cursor-not-allowed"
                >
                    {t(`applicantDetails.stages.${currentStage}`)}
                </button>
            );
        }

        if (currentStage === ApplicationStatus.OFFERED || currentStage === ApplicationStatus.INTERVIEW_SCHEDULED) {
            const otherStages = availableStages.filter(
                stage => stage !== ApplicationStatus.HIRED && stage !== ApplicationStatus.REJECTED
            );

            return (
                <div className="flex flex-col gap-2">
                    <div className="flex flex-col sm:flex-row gap-2 flex-1">
                        <button
                            onClick={() => handleUpdate(ApplicationStatus.HIRED)}
                            className="flex-1 px-2 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 whitespace-normal cursor-pointer"
                        >
                            {t("applicantDetails.button.hire")}
                        </button>
                        <button
                            onClick={() => handleUpdate(ApplicationStatus.REJECTED)}
                            className="flex-1 px-2 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 whitespace-normal cursor-pointer"
                        >
                            {t("applicantDetails.button.reject")}
                        </button>
                    </div>
                    {otherStages.length > 0 && (
                        <button
                            onClick={showModal}
                            className="flex-1 px-2 py-3 border border-gray-200 rounded-lg hover:bg-gray-50 whitespace-normal cursor-pointer"
                        >
                            <Pencil className="w-5 h-5 hidden lg:inline xl:hidden mx-auto" />
                            <span className="inline lg:hidden xl:inline">{t("applicantDetails.button.updateStage")}</span>
                        </button>
                    )}
                </div>
            );
        }

        if (availableStages.length > 0) {
            const primaryStage = availableStages[0];
            const otherStages = availableStages.slice(1);

            return (
                <div className="flex flex-col sm:flex-row gap-2">
                    <button
                        onClick={() => handleUpdate(primaryStage)}
                        className="flex-1 px-2 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 whitespace-normal cursor-pointer"
                    >
                        {t(`applicantDetails.button.${primaryStage}`)}
                    </button>
                    {otherStages.length > 0 && (
                        <button
                            onClick={showModal}
                            className="flex-1 px-2 py-3 border border-gray-200 rounded-lg hover:bg-gray-50 whitespace-normal cursor-pointer"
                        >
                            <Pencil className="w-5 h-5 hidden lg:inline xl:hidden mx-auto" />
                            <span className="inline lg:hidden xl:inline">{t("applicantDetails.button.updateStage")}</span>
                        </button>
                    )}
                </div>
            );
        }

        return null;
    };

    return (
        <div>
            {renderButtons()}

            {/* Main Update Stage Modal */}
            <Modal
                title={t("applicantDetails.modal.updateStageTitle")}
                open={isModalOpen}
                onCancel={handleCancel}
                centered
                footer={[
                    <button
                        key="cancel"
                        onClick={handleCancel}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 mr-2 cursor-pointer"
                    >
                        {t("applicantDetails.button.cancel")}
                    </button>,
                    <button
                        key="update"
                        onClick={() => handleUpdate()}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                    >
                        {t("applicantDetails.button.save")}
                    </button>
                ]}
            >
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">
                        {t("applicantDetails.modal.selectStage")}
                    </label>
                    <Select
                        value={selectedStage}
                        onChange={setSelectedStage}
                        options={stageOptions}
                        className="w-full"
                        size="large"
                    />
                </div>
            </Modal>

            {stageModals}
        </div>
    );
}
