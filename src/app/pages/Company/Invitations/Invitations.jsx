import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Avatar } from "@mui/material";
import { Popconfirm, Select, Table, Tag, notification } from "antd";
import { cancelInvitation, getCompanyInvitations } from "../../../modules/services/invitationService";
import { InvitationStatus } from "../../../lib/enums";
import useCompanyJobOptions from "../../../hooks/useCompanyJobOptions";

const STATUS_COLOR = {
  [InvitationStatus.PENDING]: "gold",
  [InvitationStatus.ACCEPTED]: "green",
  [InvitationStatus.DECLINED]: "default",
  [InvitationStatus.CANCELLED]: "default",
};

const studentName = (s) => `${s?.last_name || ""} ${s?.first_name || ""}`.trim() || s?.email || "—";

/** Employer page: every invitation the company sent, with status / job filters and withdraw. */
export default function CompanyInvitations() {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { companyInvitations, companyPagination, companyStatus } = useSelector((state) => state.invitations);
  const jobOptions = useCompanyJobOptions();

  const [status, setStatus] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = () =>
    dispatch(
      getCompanyInvitations({
        status: status || undefined,
        job_id: jobId || undefined,
        page,
        limit: pageSize,
      }),
    );

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, jobId, page, pageSize]);

  const withdraw = async (invitation) => {
    try {
      await dispatch(cancelInvitation(invitation.id)).unwrap();
      notification.info({ message: t("invitations.company.cancelled"), placement: "topRight" });
    } catch (error) {
      notification.error({ message: t("invitations.company.cancelFailed"), description: String(error), placement: "topRight" });
    }
  };

  const columns = [
    {
      title: t("invitations.companyPage.student"),
      key: "student",
      render: (_, inv) => (
        <div className="flex items-center gap-2">
          <Avatar src={inv.student?.avatar} sx={{ width: 32, height: 32, fontSize: "0.8rem" }}>
            {studentName(inv.student).charAt(0)}
          </Avatar>
          <div className="min-w-0">
            <div className="font-medium text-gray-900 truncate">{studentName(inv.student)}</div>
            <div className="text-xs text-gray-500 truncate">{inv.student?.email}</div>
          </div>
        </div>
      ),
    },
    {
      title: t("invitations.companyPage.job"),
      key: "job",
      render: (_, inv) => (
        <button
          className="text-left text-blue-600 hover:underline cursor-pointer"
          onClick={() => navigate(`/job?id=${inv.job_id}&tab=matching`)}
        >
          {inv.jobs?.title || `#${inv.job_id}`}
        </button>
      ),
    },
    {
      title: t("invitations.companyPage.status"),
      dataIndex: "status",
      align: "center",
      render: (value) => <Tag color={STATUS_COLOR[value]}>{t(`invitations.status.${value}`)}</Tag>,
    },
    {
      title: t("invitations.companyPage.sent"),
      dataIndex: "created_at",
      align: "center",
      render: (value) => (value ? new Date(value).toLocaleDateString(i18n.language) : ""),
    },
    {
      title: t("invitations.companyPage.responded"),
      dataIndex: "responded_at",
      align: "center",
      render: (value) => (value ? new Date(value).toLocaleDateString(i18n.language) : "—"),
    },
    {
      title: "",
      key: "actions",
      align: "center",
      render: (_, inv) =>
        inv.status === InvitationStatus.PENDING ? (
          <Popconfirm
            title={t("invitations.company.cancelConfirm")}
            okText={t("invitations.company.cancelInvite")}
            cancelText={t("invitations.cancel")}
            okButtonProps={{ danger: true }}
            onConfirm={() => withdraw(inv)}
          >
            <button className="text-sm text-gray-500 hover:text-red-600 cursor-pointer">
              {t("invitations.company.cancelInvite")}
            </button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <div className="flex-1 bg-gray-50 p-6 flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h4 className="text-2xl font-semibold text-gray-900">{t("invitations.companyPage.title")}</h4>
          <p className="text-sm text-gray-500">{t("invitations.companyPage.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            value={jobId}
            onChange={(v) => {
              setJobId(v ?? null);
              setPage(1);
            }}
            options={jobOptions}
            placeholder={t("applicantList.filters.allJobs")}
            className="min-w-56"
          />
          <Select
            allowClear
            value={status}
            onChange={(v) => {
              setStatus(v ?? null);
              setPage(1);
            }}
            options={Object.values(InvitationStatus).map((s) => ({ value: s, label: t(`invitations.status.${s}`) }))}
            placeholder={t("invitations.all")}
            className="min-w-40"
          />
        </div>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        dataSource={companyInvitations}
        loading={companyStatus === "loading"}
        bordered
        size="middle"
        scroll={{ x: "max-content" }}
        pagination={{
          current: page,
          pageSize,
          total: companyPagination?.total ?? 0,
          onChange: (p, size) => {
            setPage(p);
            setPageSize(size);
          },
        }}
        locale={{ emptyText: t("invitations.companyPage.empty") }}
      />
    </div>
  );
}
