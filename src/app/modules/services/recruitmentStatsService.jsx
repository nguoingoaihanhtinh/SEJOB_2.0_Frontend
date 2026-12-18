import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../AxiosInstance";

// BE: GET /api/companies/:id/stats/advanced  (src/services/company_stats.service.ts)
// Query: preset (7d|30d|90d|1y|all) or from/to (YYYY-MM-DD), group_by (day|week|month), job_id.
// Data: { company, filters: { preset, groupBy, from, to, jobId },
//         overview: { totalJobs, activeJobs, totalApplications, hiredOrOfferedCount, conversionRate,
//                     averageReviewHours, averageTimeToHireHours,
//                     growth: { applicationsPercent, hiredPercent, invitationsPercent } },
//         overview also has viewsCount, viewToApplyRate, growth.viewsPercent
//         funnel: [{ status, count, percentage, conversionFromPrevious }],   // cumulative: ever reached the stage
//         statusBreakdown: [{ status, count, percentage }],   // applications currently in each status
//         invitations: { totalSent, pending, accepted, declined, cancelled, acceptanceRate },
//         timeline: [{ period, applications, hired, invitations }],   // only periods that have data
//         jobPerformance: [{ jobId, title, status, quantity, applicationsCount, shortlistedCount, interviewCount,
//                            hiredOrOfferedCount, conversionRate, invitationsSent, invitationsAccepted }] }

// A custom range (from/to as YYYY-MM-DD) takes precedence over the preset, as in the BE.
const toQuery = ({ preset, groupBy, jobId, from, to }) => {
  const params = {};
  if (from && to) {
    params.from = from;
    params.to = to;
  } else if (preset) params.preset = preset;
  if (groupBy) params.group_by = groupBy;
  if (jobId) params.job_id = jobId;
  return params;
};

// Counts one view of a job page (POST /api/jobs/:id/views; the BE de-duplicates repeat views).
// Fire-and-forget: a failure must never break the job page.
export const recordJobView = async (jobId) => {
  if (!jobId) return;
  try {
    await api.post(`/api/jobs/${jobId}/views`);
  } catch (error) {
    console.warn("Could not record job view", error?.message);
  }
};

export const getRecruitmentStats = createAsyncThunk(
  "recruitmentStats/getRecruitmentStats",
  async ({ companyId, ...filters }, { rejectWithValue }) => {
    try {
      const response = await api.get(`/api/companies/${companyId}/stats/advanced`, { params: toQuery(filters) });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || error.message || "Failed to get recruitment stats");
    }
  },
);

// Downloads the per-job performance CSV for the same filters.
export const exportRecruitmentStatsCsv = async ({ companyId, ...filters }) => {
  const response = await api.get(`/api/companies/${companyId}/stats/advanced/export`, {
    params: toQuery(filters),
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `company-${companyId}-recruitment-stats.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

const recruitmentStatsSlice = createSlice({
  name: "recruitmentStats",
  initialState: { data: null, status: "idle", error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getRecruitmentStats.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(getRecruitmentStats.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.data = action.payload.data || null;
      })
      .addCase(getRecruitmentStats.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      });
  },
});

export default recruitmentStatsSlice.reducer;
