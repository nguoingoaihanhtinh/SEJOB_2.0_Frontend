import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import { MailOutline as MailOutlineIcon } from "@mui/icons-material";
import { Modal, Pagination, notification } from "antd";
import { getMyInvitations, respondInvitation } from "../../../../modules/services/invitationService";
import { InvitationStatus } from "../../../../lib/enums";

const PAGE_SIZE = 10;

// Tab value "" = all statuses.
const STATUS_TABS = ["", InvitationStatus.PENDING, InvitationStatus.ACCEPTED, InvitationStatus.DECLINED, InvitationStatus.CANCELLED];

const STATUS_COLOR = {
  [InvitationStatus.PENDING]: "warning",
  [InvitationStatus.ACCEPTED]: "success",
  [InvitationStatus.DECLINED]: "default",
  [InvitationStatus.CANCELLED]: "default",
};

const formatDate = (value, locale) => (value ? new Date(value).toLocaleDateString(locale) : "");

function InvitationCard({ invitation, onAccept, onDecline, isResponding }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const job = invitation.jobs || { id: invitation.job_id };
  const company = invitation.companies || {};
  const isPending = invitation.status === InvitationStatus.PENDING;

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "flex-start" }}>
        <Avatar src={company.logo} variant="rounded" sx={{ width: 56, height: 56, bgcolor: "primary.main" }}>
          {(company.name || "?").charAt(0)}
        </Avatar>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography
              variant="subtitle1"
              fontWeight={600}
              sx={{ cursor: "pointer", "&:hover": { color: "primary.main" } }}
              onClick={() => navigate(`/job?id=${job.id}`)}
            >
              {job.title}
            </Typography>
            <Chip
              size="small"
              label={t(`invitations.status.${invitation.status}`)}
              color={STATUS_COLOR[invitation.status] || "default"}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {company.name}
            {job.salary_text ? ` · ${job.salary_text}` : ""}
          </Typography>

          {invitation.message && (
            <Box sx={{ mt: 1.5, p: 1.5, bgcolor: "grey.50", borderRadius: 1, borderLeft: 3, borderColor: "primary.light" }}>
              <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>
                {invitation.message}
              </Typography>
            </Box>
          )}

          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
            {t("invitations.sentOn", { date: formatDate(invitation.created_at, i18n.language) })}
            {job.job_deadline
              ? ` · ${t("invitations.jobDeadline", { date: formatDate(job.job_deadline, i18n.language) })}`
              : ""}
          </Typography>
        </Box>

        {isPending && (
          <Stack direction={{ xs: "row", sm: "column" }} spacing={1} sx={{ minWidth: 140 }}>
            <Button variant="contained" disabled={isResponding} onClick={() => onAccept(invitation)} sx={{ textTransform: "none" }}>
              {isResponding ? <CircularProgress size={18} color="inherit" /> : t("invitations.accept")}
            </Button>
            <Button variant="outlined" color="inherit" disabled={isResponding} onClick={() => onDecline(invitation)} sx={{ textTransform: "none" }}>
              {t("invitations.decline")}
            </Button>
          </Stack>
        )}
        {invitation.status === InvitationStatus.ACCEPTED && (
          // Accepting created the application, so it is tracked in My Jobs.
          <Button variant="text" onClick={() => navigate("/profile/my-jobs")} sx={{ textTransform: "none", alignSelf: "center" }}>
            {t("invitations.viewApplication")}
          </Button>
        )}
      </Stack>
    </Paper>
  );
}

/** Student page: job invitations sent by employers, with accept (which also applies) / decline. */
export default function Invitation() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { myInvitations, myPagination, myStatus, respondingId } = useSelector((state) => state.invitations);
  const currentUser = useSelector((state) => state.auth.user);
  const studentInfo = Array.isArray(currentUser?.student_info) ? currentUser.student_info[0] : currentUser?.student_info;
  // Employers only see students who opted in, so explain why there may be no invitations.
  const isHiddenFromEmployers = Boolean(currentUser) && studentInfo?.open_for_opportunities !== true;
  const [statusTab, setStatusTab] = useState("");
  const [page, setPage] = useState(1);
  const [declineTarget, setDeclineTarget] = useState(null);
  const [acceptTarget, setAcceptTarget] = useState(null);

  const load = () => dispatch(getMyInvitations({ status: statusTab || undefined, page, limit: PAGE_SIZE }));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusTab, page]);

  const respond = async (invitation, status) => {
    try {
      await dispatch(respondInvitation({ id: invitation.id, status })).unwrap();
      return true;
    } catch (error) {
      notification.error({ message: t("invitations.respondFailed"), description: String(error), placement: "topRight" });
      return false;
    }
  };

  // Accepting submits an application with the student's profile and current CV (done by the BE), so it is
  // confirmed first. The student stays on this page; the application shows up in My Jobs.
  const handleConfirmAccept = async () => {
    const target = acceptTarget;
    setAcceptTarget(null);
    if (target && (await respond(target, InvitationStatus.ACCEPTED))) {
      notification.success({
        message: t("invitations.accepted"),
        description: (
          <button
            className="text-blue-600 hover:underline cursor-pointer"
            onClick={() => navigate("/profile/my-jobs")}
          >
            {t("invitations.viewApplication")}
          </button>
        ),
        placement: "topRight",
      });
      // The item no longer matches the "Pending" tab.
      if (statusTab) load();
    }
  };

  const handleConfirmDecline = async () => {
    const target = declineTarget;
    setDeclineTarget(null);
    if (target && (await respond(target, InvitationStatus.DECLINED))) {
      notification.info({ message: t("invitations.declined"), placement: "topRight" });
      // The item no longer matches the "Pending" tab.
      if (statusTab) load();
    }
  };

  return (
    <Box>
      <Typography variant="h5" fontWeight={600} sx={{ mb: 0.5 }}>
        {t("invitations.title")}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("invitations.subtitle")}
      </Typography>

      {isHiddenFromEmployers && (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={() => navigate("/profile/user-profile")} sx={{ textTransform: "none" }}>
              {t("invitations.goToProfile")}
            </Button>
          }
        >
          {t("invitations.hiddenFromEmployers")}
        </Alert>
      )}

      <Tabs
        value={statusTab}
        onChange={(_, value) => {
          setStatusTab(value);
          setPage(1);
        }}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        {STATUS_TABS.map((status) => (
          <Tab
            key={status || "all"}
            value={status}
            label={status ? t(`invitations.status.${status}`) : t("invitations.all")}
            sx={{ textTransform: "none" }}
          />
        ))}
      </Tabs>

      {myStatus === "loading" && myInvitations.length === 0 ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : myStatus === "failed" ? (
        <Box sx={{ textAlign: "center", py: 8 }}>
          <Typography color="error" sx={{ mb: 2 }}>
            {t("invitations.loadFailed")}
          </Typography>
          <Button variant="outlined" onClick={load}>
            {t("invitations.retry")}
          </Button>
        </Box>
      ) : myInvitations.length === 0 ? (
        <Box sx={{ textAlign: "center", py: 8, color: "text.secondary" }}>
          <MailOutlineIcon sx={{ fontSize: 80, opacity: 0.4, mb: 2 }} />
          <Typography sx={{ mb: 2 }}>{t("invitations.empty")}</Typography>
          <Button variant="outlined" onClick={() => navigate("/jobs")} sx={{ textTransform: "none" }}>
            {t("invitations.exploreJobs")}
          </Button>
        </Box>
      ) : (
        <Stack spacing={2}>
          {myInvitations.map((invitation) => (
            <InvitationCard
              key={invitation.id}
              invitation={invitation}
              onAccept={setAcceptTarget}
              onDecline={setDeclineTarget}
              isResponding={respondingId === invitation.id}
            />
          ))}
          {(myPagination?.total ?? 0) > PAGE_SIZE && (
            <Box sx={{ display: "flex", justifyContent: "center", pt: 1 }}>
              <Pagination current={page} pageSize={PAGE_SIZE} total={myPagination.total} onChange={setPage} showSizeChanger={false} />
            </Box>
          )}
        </Stack>
      )}

      <Modal
        title={t("invitations.declineTitle")}
        open={!!declineTarget}
        onCancel={() => setDeclineTarget(null)}
        onOk={handleConfirmDecline}
        okText={t("invitations.decline")}
        cancelText={t("invitations.cancel")}
        okButtonProps={{ danger: true }}
        centered
      >
        <p>{t("invitations.declineConfirm", { job: declineTarget?.jobs?.title || "" })}</p>
      </Modal>

      <Modal
        title={t("invitations.acceptTitle")}
        open={!!acceptTarget}
        onCancel={() => setAcceptTarget(null)}
        onOk={handleConfirmAccept}
        okText={t("invitations.accept")}
        cancelText={t("invitations.cancel")}
        centered
      >
        <p>
          {t("invitations.acceptConfirm", {
            job: acceptTarget?.jobs?.title || "",
            company: acceptTarget?.companies?.name || "",
          })}
        </p>
      </Modal>
    </Box>
  );
}
