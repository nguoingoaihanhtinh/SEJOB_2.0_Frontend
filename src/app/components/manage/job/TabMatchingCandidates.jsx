import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Avatar } from "@mui/material";
import { Input, Modal, Popconfirm, Spin, notification } from "antd";
import { LoadingOutlined } from "@ant-design/icons";
import { CheckCircle2, MapPin, Send } from "lucide-react";
import { getMatchingStudents } from "../../../modules/services/recommendationService";
import {
  cancelInvitation,
  createInvitation,
  getCompanyInvitations,
} from "../../../modules/services/invitationService";
import { InvitationStatus } from "../../../lib/enums";

const MATCH_LIMIT = 20;

const studentName = (student) => {
  const user = student.users || {};
  return `${user.last_name || ""} ${user.first_name || ""}`.trim() || user.email || `#${student.user_id}`;
};

const matchClass = (percent) =>
  percent >= 70 ? "bg-emerald-50 text-emerald-700" : percent >= 40 ? "bg-blue-50 text-blue-700" : "bg-gray-100 text-gray-600";

/**
 * Employer tab on a job: students whose profile matches the job (GET /api/recommendations/students/:jobId,
 * which already leaves out students who applied and flags invited ones), with invite / cancel actions.
 */
export default function TabMatchingCandidates({ job }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { companyInvitations, sendStatus } = useSelector((state) => state.invitations);

  const [students, setStudents] = useState([]);
  const [loadState, setLoadState] = useState("idle");
  const [inviteTarget, setInviteTarget] = useState(null);
  const [message, setMessage] = useState("");

  const loadInvitations = useCallback(() => {
    if (job?.id) dispatch(getCompanyInvitations({ job_id: job.id, status: InvitationStatus.PENDING, limit: 100 }));
  }, [dispatch, job?.id]);

  useEffect(() => {
    if (!job?.id) return;
    let cancelled = false;
    setLoadState("loading");
    dispatch(getMatchingStudents({ jobId: job.id, limit: MATCH_LIMIT }))
      .unwrap()
      .then((res) => {
        if (cancelled) return;
        // The BE already returns only students who opted in (open_for_opportunities = true); keep the same rule here.
        setStudents((res?.data || []).filter((s) => s.open_for_opportunities === true));
        setLoadState("succeeded");
      })
      .catch(() => !cancelled && setLoadState("failed"));
    loadInvitations();
    return () => {
      cancelled = true;
    };
  }, [dispatch, job?.id, loadInvitations]);

  // Pending invitation per student, so an employer can cancel it from this tab.
  const pendingByStudent = useMemo(() => {
    const map = new Map();
    companyInvitations
      .filter((i) => i.job_id === job?.id && i.status === InvitationStatus.PENDING)
      .forEach((i) => map.set(i.student_user_id, i));
    return map;
  }, [companyInvitations, job?.id]);

  const setStudentInvitation = (userId, invitationStatus) =>
    setStudents((list) =>
      list.map((s) =>
        s.user_id === userId
          ? {
              ...s,
              invitation_status: invitationStatus,
              is_invited: invitationStatus === InvitationStatus.PENDING || invitationStatus === InvitationStatus.ACCEPTED,
            }
          : s,
      ),
    );

  const openInvite = (student) => {
    setInviteTarget(student);
    setMessage(t("invitations.company.defaultMessage", { name: student.users?.first_name || "", job: job?.title || "" }));
  };

  const sendInvite = async () => {
    if (!inviteTarget) return;
    try {
      await dispatch(
        createInvitation({ jobId: job.id, studentUserId: inviteTarget.user_id, message: message.trim() }),
      ).unwrap();
      setStudentInvitation(inviteTarget.user_id, InvitationStatus.PENDING);
      notification.success({ message: t("invitations.company.sent"), placement: "topRight" });
      setInviteTarget(null);
    } catch (error) {
      notification.error({ message: t("invitations.company.sendFailed"), description: String(error), placement: "topRight" });
    }
  };

  const handleCancel = async (student) => {
    const invitation = pendingByStudent.get(student.user_id);
    if (!invitation) return;
    try {
      await dispatch(cancelInvitation(invitation.id)).unwrap();
      setStudentInvitation(student.user_id, InvitationStatus.CANCELLED);
      notification.info({ message: t("invitations.company.cancelled"), placement: "topRight" });
    } catch (error) {
      notification.error({ message: t("invitations.company.cancelFailed"), description: String(error), placement: "topRight" });
    }
  };

  if (loadState === "loading" || loadState === "idle") {
    return (
      <div className="flex justify-center py-16">
        <Spin indicator={<LoadingOutlined spin />} size="large" />
      </div>
    );
  }

  return (
    <div className="space-y-4 py-5 px-5 lg:px-10">
      <p className="text-sm text-gray-500">{t("invitations.company.subtitle")}</p>

      {loadState === "failed" && <p className="text-red-600 py-8 text-center">{t("invitations.company.loadFailed")}</p>}
      {loadState === "succeeded" && students.length === 0 && (
        <p className="text-gray-500 py-8 text-center">{t("invitations.company.empty")}</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {students.map((student) => {
          const name = studentName(student);
          const percent = Math.round(student.match_percentage ?? 0);
          const skills = student.skills || [];
          const pendingInvitation = pendingByStudent.get(student.user_id);

          return (
            <div key={student.user_id} className="border border-gray-200 rounded-xl p-4 bg-white flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <Avatar src={student.users?.avatar} sx={{ width: 48, height: 48, bgcolor: "primary.main" }}>
                  {name.charAt(0)}
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-gray-900 truncate">{name}</h4>
                    <span className={`text-xs font-semibold rounded-full px-2 py-0.5 whitespace-nowrap ${matchClass(percent)}`}>
                      {t("invitations.company.match", { percent })}
                    </span>
                  </div>
                  {student.desired_positions?.length > 0 && (
                    <p className="text-sm text-gray-600 truncate">{student.desired_positions.join(", ")}</p>
                  )}
                  {student.location && (
                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" /> {student.location}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {skills.length === 0 && <span className="text-xs text-gray-400">{t("invitations.company.noSkills")}</span>}
                {skills.slice(0, 6).map((skill) => (
                  <span key={skill} className="text-xs bg-gray-100 text-gray-700 rounded px-2 py-0.5">
                    {skill}
                  </span>
                ))}
                {skills.length > 6 && <span className="text-xs text-gray-400">+{skills.length - 6}</span>}
              </div>

              <div className="flex items-center justify-end gap-3 mt-auto">
                {student.invitation_status === InvitationStatus.ACCEPTED ? (
                  <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> {t("invitations.status.accepted")}
                  </span>
                ) : student.is_invited ? (
                  <>
                    <span className="flex items-center gap-1 text-sm text-emerald-600 font-medium">
                      <CheckCircle2 className="w-4 h-4" /> {t("invitations.company.invited")}
                    </span>
                    {pendingInvitation && (
                      <Popconfirm
                        title={t("invitations.company.cancelConfirm")}
                        okText={t("invitations.company.cancelInvite")}
                        cancelText={t("invitations.cancel")}
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleCancel(student)}
                      >
                        <button className="text-sm text-gray-500 hover:text-red-600 cursor-pointer">
                          {t("invitations.company.cancelInvite")}
                        </button>
                      </Popconfirm>
                    )}
                  </>
                ) : (
                  <>
                    {student.invitation_status === InvitationStatus.DECLINED && (
                      <span className="text-xs text-gray-400">{t("invitations.company.declinedBefore")}</span>
                    )}
                    <button
                      onClick={() => openInvite(student)}
                      className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 cursor-pointer"
                    >
                      <Send className="w-4 h-4" /> {t("invitations.company.invite")}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        title={t("invitations.company.inviteTitle", { name: inviteTarget ? studentName(inviteTarget) : "" })}
        open={!!inviteTarget}
        onCancel={() => setInviteTarget(null)}
        onOk={sendInvite}
        okText={t("invitations.company.send")}
        cancelText={t("invitations.cancel")}
        confirmLoading={sendStatus === "loading"}
        centered
      >
        <label className="block text-sm font-medium text-gray-700 mb-2">{t("invitations.company.messageLabel")}</label>
        {/* antd draws the character count absolutely below the textarea: leave room so it does not cover the footer. */}
        <div className="pb-6">
          <Input.TextArea value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={1000} showCount />
        </div>
      </Modal>
    </div>
  );
}
