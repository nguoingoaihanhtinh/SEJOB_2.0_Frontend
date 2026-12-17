import { useState, useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Search, Filter, MoreHorizontal, MoreVertical, Eye, Edit } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Spin, Table } from "antd";
import { LoadingOutlined } from "@ant-design/icons";
import { useDispatch, useSelector } from "react-redux";
import { getCompanyApplications } from "../../../modules/services/applicationsService";
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../components/ui";
import { Avatar } from "@mui/material";
import { ApplicationStatus } from "../../../lib/enums";
import ApplicantKanban from "./partials/ApplicantKanban";

// Pipeline columns, in hiring order. Values must match ApplicationStatus (BE enum).
const stages = [
  ApplicationStatus.APPLIED,
  ApplicationStatus.VIEWED,
  ApplicationStatus.SHORTLISTED,
  ApplicationStatus.INTERVIEW_SCHEDULED,
  ApplicationStatus.OFFERED,
  ApplicationStatus.HIRED,
  ApplicationStatus.REJECTED,
];

// The pipeline shows every application at once, so it loads one large page instead of the table's page.
const PIPELINE_LIMIT = 100;

const getFullName = (applicant) => applicant.full_name || applicant.student?.full_name || "";

const STATUS_CONFIG = {
  Applied: { bgColor: "bg-blue-600", textColor: "text-white", borderColor: "border-blue-200" },
  Viewed: { bgColor: "bg-yellow-50", textColor: "text-yellow-700", borderColor: "border-yellow-200" },
  Shortlisted: { bgColor: "bg-indigo-50", textColor: "text-indigo-700", borderColor: "border-indigo-200" },
  Interview_Scheduled: { bgColor: "bg-cyan-50", textColor: "text-cyan-700", borderColor: "border-cyan-200" },
  Offered: { bgColor: "bg-yellow-50", textColor: "text-yellow-700", borderColor: "border-yellow-200" },
  Hired: { bgColor: "bg-emerald-50", textColor: "text-emerald-700", borderColor: "border-emerald-200" },
  Rejected: { bgColor: "bg-red-50", textColor: "text-red-700", borderColor: "border-red-200" },
  Cancelled: { bgColor: "bg-gray-50", textColor: "text-gray-700", borderColor: "border-gray-200" },
};

export default function ApplicantsTable() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [view, setView] = useState("table");
  const [search, setSearch] = useState("");
  const { applications, pagination } = useSelector((state) => state.applications);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  // Own loading flag: the slice's `status` also turns "loading" while a stage is being saved,
  // which would blank the whole board on every drag.
  const [isListLoading, setIsListLoading] = useState(false);

  // Refetch whenever the page, page size or view changes (the BE paginates).
  useEffect(() => {
    const params = view === "pipeline" ? { page: 1, limit: PIPELINE_LIMIT } : { page: currentPage, limit: pageSize };
    setIsListLoading(true);
    dispatch(getCompanyApplications(params)).finally(() => setIsListLoading(false));
  }, [dispatch, view, currentPage, pageSize]);

  // The BE has no search param, so the search filters the applications already loaded.
  const filteredApplicants = useMemo(() => {
    if (!applications || applications.length === 0) return [];
    const keyword = search.trim().toLowerCase();
    if (!keyword) return applications;
    return applications.filter((a) => {
      const haystack = `${getFullName(a)} ${a.email || ""}`.toLowerCase();
      return haystack.includes(keyword);
    });
  }, [search, applications]);

  const handleSeeApplication = (applicant) => {
    navigate(`/applicants/${applicant.id}`, { state: { status: applicant.status } });
  };

  const getColumns = () => [
    {
      title: t("applicantList.table.fullName"),
      dataIndex: "full_name",
      key: "full_name",
      onHeaderCell: () => ({
        style: { textAlign: "center" },
      }),
      render: (_, applicant) => {
        const fullName = getFullName(applicant);
        const altName = fullName
          .split(" ")
          .filter(Boolean)
          .map((n) => n[0])
          .join("")
          .substring(0, 2);
        return (
          <div className={`flex items-center gap-2 ${applicant.status === ApplicationStatus.APPLIED ? "pl-2" : ""}`}>
            {applicant.status === ApplicationStatus.APPLIED && (
              <span className="absolute left-0 h-2/3 w-1 rounded-r transition-colors bg-primary" />
            )}
            <Avatar src={applicant.avatar} sx={{ width: 40, height: 40, bgcolor: "primary.main", fontSize: "1rem" }}>
              {altName}
            </Avatar>
            <span className="font-medium text-gray-900">{fullName || "N/A"}</span>
          </div>
        );
      },
    },
    {
      title: t("applicantList.table.email"),
      dataIndex: "email",
      key: "email",
      onHeaderCell: () => ({
        style: { textAlign: "center" },
      }),
    },
    {
      title: t("applicantList.table.jobRole"),
      dataIndex: "job",
      key: "job",
      align: "center",
      render: (job) => job?.title || "N/A",
    },
    {
      title: "Score",
      dataIndex: "cv_score",
      key: "cv_score",
      align: "center",
      sorter: (a, b) => (a.cv_score || 0) - (b.cv_score || 0),
      render: (score) => {
        if (score === null || score === undefined) return <span className="text-gray-400">N/A</span>;
        
        let colorClass = "text-red-600 font-bold";
        if (score >= 80) colorClass = "text-emerald-600 font-bold";
        else if (score >= 55) colorClass = "text-blue-600 font-bold";
        else if (score >= 35) colorClass = "text-orange-600 font-bold";

        return (
          <div className="flex flex-col items-center">
            <span className={colorClass}>{score}%</span>
            <div className="w-12 h-1 bg-gray-100 rounded-full mt-1 overflow-hidden">
               <div 
                 className={`h-full ${score >= 80 ? 'bg-emerald-500' : score >= 55 ? 'bg-blue-500' : score >= 35 ? 'bg-orange-500' : 'bg-red-500'}`} 
                 style={{ width: `${score}%` }}
               />
            </div>
          </div>
        );
      },
    },
    {
      title: t("applicantList.table.hiringStage"),
      dataIndex: "status",
      key: "status",
      align: "center",
      render: (status) => {
        const config = STATUS_CONFIG[status] || STATUS_CONFIG.Applied;
        return (
          <Badge
            className={`${config.bgColor} ${config.textColor} border ${config.borderColor} hover:${config.bgColor}
                            w-25 items-center justify-center py-1 font-medium text-sm`}
          >
            {t(`applicantList.table.stages.${status}`)}
          </Badge>
        );
      },
    },
    {
      title: t("applicantList.table.appliedDate"),
      dataIndex: "created_at",
      key: "created_at",
      align: "center",
      render: (createdAt) => {
        const date = new Date(createdAt);
        return date.toLocaleDateString("en-GB");
      },
    },
    {
      title: t("actions"),
      key: "action",
      align: "center",
      render: (_, applicant) => (
        <div className="flex items-center justify-center gap-2">
          <button
            className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 cursor-pointer"
            onClick={() => handleSeeApplication(applicant)}
          >
            {t("applicantList.table.seeApplication")}
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-white" align="center" side="left">
              <DropdownMenuItem onClick={() => handleSeeApplication(applicant)}>
                <Eye className="w-4 h-4 mr-2" />
                {t("applicantList.table.seeApplication")}
              </DropdownMenuItem>
              {/* Stage changes live on the details page (ChangeStageButton), with its interview/offer modals. */}
              <DropdownMenuItem onClick={() => handleSeeApplication(applicant)}>
                <Edit className="w-4 h-4 mr-2" />
                {t("applicantList.table.editStage")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  return (
    <div className="flex-1 bg-gray-50 p-6 flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 shrink-0">
        <div className="flex items-center justify-between">
          <h4 className="text-2xl font-semibold text-gray-900">
            {t("applicantList.title")}: <span className="font-bold">{pagination?.total ?? 0}</span>
          </h4>
        </div>

        {/* Search Bar */}
        <div className="flex-1 flex items-center justify-end gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder={t("applicantList.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg bg-white hover:bg-gray-50">
            <Filter className="w-4 h-4" />
            {t("applicantList.filter")}
          </button>

          <button
            onClick={() => setView("pipeline")}
            className={`px-4 py-2 rounded-lg ${
              view === "pipeline" ? "bg-blue-50 text-blue-600" : "bg-white text-gray-700"
            }`}
          >
            {t("applicantList.pipelineView")}
          </button>

          <button
            onClick={() => setView("table")}
            className={`px-4 py-2 rounded-lg ${view === "table" ? "bg-blue-600 text-white" : "bg-white text-gray-700"}`}
          >
            {t("applicantList.tableView")}
          </button>
        </div>
      </div>

      {view === "table" &&
        (isListLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Spin indicator={<LoadingOutlined spin />} size="large" />
          </div>
        ) : (
          <div className="relative flex flex-col">
            <Table
              rowClassName={(record) => {
                return record.status === "Applied" ? "bg-blue-50 font-semibold" : "";
              }}
              columns={getColumns()}
              dataSource={filteredApplicants}
              rowKey="id"
              bordered
              size="middle"
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: pagination?.total ?? 0,
                onChange: (newPage, newPageSize) => {
                  setCurrentPage(newPage);
                  setPageSize(newPageSize);
                },
              }}
              scroll={{ y: "70vh", x: "max-content" }}
              className="custom-ant-table-2 flex-1"
              locale={{ emptyText: t("applicantList.table.noApplicants") }}
            />
          </div>
        ))}

      {/* Pipeline (Kanban) View */}
      {view === "pipeline" &&
        (isListLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Spin indicator={<LoadingOutlined spin />} size="large" />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {(pagination?.total ?? 0) > (applications?.length ?? 0) && (
              <p className="text-sm text-orange-600">
                {t("applicantList.pipeline.truncated", { shown: applications.length, total: pagination.total })}
              </p>
            )}
            <ApplicantKanban stages={stages} applicants={filteredApplicants} onOpen={handleSeeApplication} />
          </div>
        ))}
    </div>
  );
}
