import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DatePicker, Segmented, Select, Spin, Table, notification } from "antd";
import { ArrowDownRight, ArrowUpRight, Download, Minus } from "lucide-react";
import { exportRecruitmentStatsCsv, getRecruitmentStats } from "@/modules/services/recruitmentStatsService";
import useCompanyJobOptions from "@/hooks/useCompanyJobOptions";

// Validated categorical palette, slots 1-3 in fixed order (see the dataviz reference palette).
const SERIES = [
  { key: "applications", color: "#257de0" },
  { key: "hired", color: "#f47230" },
  { key: "invitations", color: "#00b894" },
];
const BAR_COLOR = SERIES[0].color;
const AXIS_TICK = { fill: "#6b7280", fontSize: 12 };
const PRESETS = ["7d", "30d", "90d", "1y", "all"];
const DAY_MS = 24 * 60 * 60 * 1000;

// Same bucket keys as the BE (UTC): day "YYYY-MM-DD", week = Monday "YYYY-MM-DD", month "YYYY-MM".
const bucketKey = (date, groupBy) => {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  if (groupBy === "month") return `${y}-${m}`;
  let d = date;
  if (groupBy === "week") {
    d = new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate()));
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() || 7) - 1));
  }
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

const keyToDate = (key) => new Date(key.length === 7 ? `${key}-01T00:00:00Z` : `${key}T00:00:00Z`);

// The BE only returns periods that have data; fill the gaps with zeros so the lines do not skip them.
const fillTimeline = (timeline, filters) => {
  const groupBy = filters?.groupBy || "day";
  const byKey = new Map(timeline.map((t) => [t.period, t]));
  const start = filters?.from ? new Date(filters.from) : timeline[0] && keyToDate(timeline[0].period);
  const end = filters?.to ? new Date(filters.to) : timeline.at(-1) && keyToDate(timeline.at(-1).period);
  if (!start || !end) return timeline;

  const result = [];
  const cursor = new Date(start);
  for (let guard = 0; cursor <= end && guard < 400; guard++) {
    const key = bucketKey(cursor, groupBy);
    if (!result.length || result.at(-1).period !== key) {
      result.push(byKey.get(key) || { period: key, applications: 0, hired: 0, invitations: 0 });
    }
    if (groupBy === "month") cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
    else cursor.setTime(cursor.getTime() + (groupBy === "week" ? 7 : 1) * DAY_MS);
  }
  return result;
};

const formatHours = (hours, t) => {
  if (hours === null || hours === undefined) return "—";
  return hours >= 48
    ? t("company.dashboard.analytics.days", { count: Math.round(hours / 24) })
    : t("company.dashboard.analytics.hours", { count: Math.round(hours) });
};

function Growth({ value }) {
  const { t } = useTranslation();
  if (value === null || value === undefined) return <span className="text-xs text-gray-400">{t("company.dashboard.analytics.noComparison")}</span>;
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus;
  return (
    <span className="text-xs text-gray-500 flex items-center gap-0.5">
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {t("company.dashboard.analytics.vsPrevious", { percent: `${value > 0 ? "+" : ""}${value}` })}
    </span>
  );
}

function StatTile({ label, value, children }) {
  return (
    <div className="border border-gray-200 rounded-lg p-4 flex flex-col gap-1">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-2xl font-semibold text-gray-900 tabular-nums">{value}</span>
      {children}
    </div>
  );
}

function StatusBars({ funnel }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...funnel.map((f) => f.count));
  return (
    <div className="space-y-2">
      {funnel.map(({ status, count, percentage }) => (
        <div key={status} className="grid grid-cols-[8rem_1fr_6rem] sm:grid-cols-[10rem_1fr_7rem] items-center gap-3 text-sm">
          <span className="text-gray-600 truncate">{t(`applicantList.table.stages.${status}`)}</span>
          <div className="h-5 bg-gray-50 rounded">
            {count > 0 && <div className="h-5 rounded" style={{ width: `${(count / max) * 100}%`, backgroundColor: BAR_COLOR }} />}
          </div>
          <span className="text-gray-900 font-medium tabular-nums text-right">
            {count}
            <span className="text-gray-500 font-normal ml-2">{percentage}%</span>
          </span>
        </div>
      ))}
    </div>
  );
}

// Cumulative hiring funnel: applications that ever reached each stage, with the step-to-step conversion.
function CumulativeFunnel({ funnel }) {
  const { t } = useTranslation();
  const top = Math.max(1, funnel[0]?.count ?? 0);
  return (
    <div className="space-y-2">
      {funnel.map(({ status, count, conversionFromPrevious }) => (
        <div key={status} className="grid grid-cols-[8rem_1fr_6rem] sm:grid-cols-[10rem_1fr_7rem] items-center gap-3 text-sm">
          <span className="text-gray-600 truncate">{t(`applicantList.table.stages.${status}`)}</span>
          <div className="h-5 bg-gray-50 rounded">
            {count > 0 && <div className="h-5 rounded" style={{ width: `${(count / top) * 100}%`, backgroundColor: BAR_COLOR }} />}
          </div>
          <span className="text-gray-900 font-medium tabular-nums text-right">
            {count}
            {conversionFromPrevious !== null && conversionFromPrevious !== undefined && (
              <span className="text-gray-500 font-normal ml-2" title={t("company.dashboard.analytics.fromPrevious")}>
                {conversionFromPrevious}%
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Company dashboard: recruitment analytics from GET /api/companies/:id/stats/advanced. */
export default function RecruitmentAnalytics({ companyId }) {
  const { t, i18n } = useTranslation();
  const dispatch = useDispatch();
  const { data, status, error } = useSelector((state) => state.recruitmentStats);
  const [preset, setPreset] = useState("30d");
  // Custom date range [dayjs, dayjs]; when set it replaces the preset.
  const [range, setRange] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const jobOptions = useCompanyJobOptions();

  const filters = useMemo(
    () => ({
      preset: range ? undefined : preset,
      from: range ? range[0].format("YYYY-MM-DD") : undefined,
      to: range ? range[1].format("YYYY-MM-DD") : undefined,
      jobId: jobId || undefined,
    }),
    [preset, range, jobId],
  );

  useEffect(() => {
    if (companyId) dispatch(getRecruitmentStats({ companyId, ...filters }));
  }, [dispatch, companyId, filters]);

  const timeline = useMemo(() => {
    if (!data?.timeline) return [];
    const groupBy = data.filters?.groupBy;
    return fillTimeline(data.timeline, data.filters).map((p) => ({
      ...p,
      label: keyToDate(p.period).toLocaleDateString(i18n.language, {
        timeZone: "UTC",
        ...(groupBy === "month" ? { month: "short", year: "2-digit" } : { day: "2-digit", month: "2-digit" }),
      }),
    }));
  }, [data, i18n.language]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportRecruitmentStatsCsv({ companyId, ...filters });
    } catch {
      notification.error({ message: t("company.dashboard.analytics.exportFailed"), placement: "topRight" });
    } finally {
      setExporting(false);
    }
  };

  const overview = data?.overview;
  const invitations = data?.invitations;

  const jobColumns = [
    { title: t("company.dashboard.analytics.job"), dataIndex: "title", ellipsis: true, width: 240 },
    { title: t("company.dashboard.analytics.views"), dataIndex: "viewsCount", align: "right", sorter: (a, b) => (a.viewsCount ?? 0) - (b.viewsCount ?? 0) },
    {
      title: t("company.dashboard.analytics.viewToApply"),
      dataIndex: "viewToApplyRate",
      align: "right",
      render: (v) => (v === null || v === undefined ? "—" : `${v}%`),
    },
    { title: t("company.dashboard.analytics.applications"), dataIndex: "applicationsCount", align: "right", defaultSortOrder: "descend", sorter: (a, b) => a.applicationsCount - b.applicationsCount },
    { title: t("applicantList.table.stages.Shortlisted"), dataIndex: "shortlistedCount", align: "right" },
    { title: t("applicantList.table.stages.Interview_Scheduled"), dataIndex: "interviewCount", align: "right" },
    { title: t("company.dashboard.analytics.hiredOrOffered"), dataIndex: "hiredOrOfferedCount", align: "right", sorter: (a, b) => a.hiredOrOfferedCount - b.hiredOrOfferedCount },
    { title: t("company.dashboard.analytics.conversion"), dataIndex: "conversionRate", align: "right", sorter: (a, b) => a.conversionRate - b.conversionRate, render: (v) => `${v}%` },
    {
      title: t("company.dashboard.analytics.invitationsColumn"),
      key: "invitations",
      align: "right",
      render: (_, r) => `${r.invitationsAccepted}/${r.invitationsSent}`,
    },
  ];

  return (
    <div className="bg-white rounded-xl py-4 px-6 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{t("company.dashboard.analytics.title")}</h3>
          <p className="text-sm text-gray-500">{t("company.dashboard.analytics.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            value={jobId}
            onChange={(v) => setJobId(v ?? null)}
            options={jobOptions}
            placeholder={t("company.dashboard.analytics.allJobs")}
            className="min-w-48"
          />
          <Segmented
            value={range ? null : preset}
            onChange={(value) => {
              setRange(null);
              setPreset(value);
            }}
            options={PRESETS.map((p) => ({ value: p, label: t(`company.dashboard.analytics.presets.${p}`) }))}
          />
          <DatePicker.RangePicker
            value={range}
            onChange={(value) => setRange(value && value[0] && value[1] ? value : null)}
            disabledDate={(d) => d && d.isAfter(new Date(), "day")}
            allowClear
            format="DD/MM/YYYY"
            placeholder={[t("company.dashboard.analytics.from"), t("company.dashboard.analytics.to")]}
          />
          <button
            onClick={handleExport}
            disabled={exporting || !data}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" /> CSV
          </button>
        </div>
      </div>

      {status === "loading" && !data ? (
        <div className="flex justify-center py-10">
          <Spin />
        </div>
      ) : status === "failed" ? (
        <p className="text-red-600 text-sm py-6 text-center">{error || t("company.dashboard.analytics.loadFailed")}</p>
      ) : data ? (
        <Spin spinning={status === "loading"}>
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatTile label={t("company.dashboard.analytics.views")} value={overview.viewsCount ?? 0}>
                <Growth value={overview.growth?.viewsPercent} />
              </StatTile>
              <StatTile
                label={t("company.dashboard.analytics.viewToApply")}
                value={overview.viewToApplyRate === null || overview.viewToApplyRate === undefined ? "—" : `${overview.viewToApplyRate}%`}
              />
              <StatTile label={t("company.dashboard.analytics.applications")} value={overview.totalApplications}>
                <Growth value={overview.growth?.applicationsPercent} />
              </StatTile>
              <StatTile label={t("company.dashboard.analytics.hiredOrOffered")} value={overview.hiredOrOfferedCount}>
                <Growth value={overview.growth?.hiredPercent} />
              </StatTile>
              <StatTile label={t("company.dashboard.analytics.conversion")} value={`${overview.conversionRate}%`} />
              <StatTile label={t("company.dashboard.analytics.avgReview")} value={formatHours(overview.averageReviewHours, t)} />
              <StatTile label={t("company.dashboard.analytics.avgTimeToHire")} value={formatHours(overview.averageTimeToHireHours, t)} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section>
                <h4 className="font-medium text-gray-800 mb-1">{t("company.dashboard.analytics.funnel")}</h4>
                <p className="text-xs text-gray-500 mb-3">{t("company.dashboard.analytics.funnelHint")}</p>
                <CumulativeFunnel funnel={data.funnel || []} />
              </section>
              <section>
                <h4 className="font-medium text-gray-800 mb-1">{t("company.dashboard.analytics.byStatus")}</h4>
                <p className="text-xs text-gray-500 mb-3">{t("company.dashboard.analytics.byStatusHint")}</p>
                <StatusBars funnel={data.statusBreakdown || []} />
              </section>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section>
                <h4 className="font-medium text-gray-800 mb-3">{t("company.dashboard.analytics.invitations")}</h4>
                <div className="grid grid-cols-2 gap-3">
                  <StatTile label={t("company.dashboard.analytics.invitationsSent")} value={invitations.totalSent}>
                    <Growth value={overview.growth?.invitationsPercent} />
                  </StatTile>
                  <StatTile label={t("company.dashboard.analytics.acceptanceRate")} value={`${invitations.acceptanceRate}%`} />
                </div>
                <p className="text-sm text-gray-600 mt-3">
                  {["pending", "accepted", "declined", "cancelled"]
                    .map((s) => `${t(`invitations.status.${s}`)}: ${invitations[s]}`)
                    .join(" · ")}
                </p>
              </section>
            </div>

            <section>
              <h4 className="font-medium text-gray-800 mb-2">{t("company.dashboard.analytics.timeline")}</h4>
              {timeline.length === 0 ? (
                <p className="text-sm text-gray-500 py-6 text-center">{t("company.dashboard.analytics.noData")}</p>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={timeline} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#e5e7eb" }} minTickGap={16} />
                    <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
                    <Tooltip cursor={{ stroke: "#d1d5db" }} />
                    <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
                    {SERIES.map(({ key, color }) => (
                      <Line
                        key={key}
                        type="monotone"
                        dataKey={key}
                        name={t(`company.dashboard.analytics.series.${key}`)}
                        stroke={color}
                        strokeWidth={2}
                        dot={timeline.length <= 31 ? { r: 3, strokeWidth: 0, fill: color } : false}
                        activeDot={{ r: 5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              )}
            </section>

            <section>
              <h4 className="font-medium text-gray-800 mb-2">{t("company.dashboard.analytics.topJobs")}</h4>
              <Table
                size="small"
                rowKey="jobId"
                columns={jobColumns}
                dataSource={data.jobPerformance || []}
                pagination={{ pageSize: 5, hideOnSinglePage: true }}
                scroll={{ x: "max-content" }}
                locale={{ emptyText: t("company.dashboard.analytics.noData") }}
              />
            </section>
          </div>
        </Spin>
      ) : null}
    </div>
  );
}
