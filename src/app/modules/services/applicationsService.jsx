import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../AxiosInstance";

const apiBaseUrl = "/api/applications";
const companyApiBaseUrl = apiBaseUrl + "/company";
const adminApiBaseUrl = apiBaseUrl + "/admin";

// Service applications for the company
export const getCompanyApplications = createAsyncThunk(
    "applications/getCompanyApplications",
    async (params = {}, { rejectWithValue }) => {
        try {
            const queryParams = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) => value !== undefined && value !== null && value !== ""
                )
            );
            const response = await api.get(`${companyApiBaseUrl}/list`, {
                params: queryParams,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const getCompanyApplicationsByJobId = createAsyncThunk(
    "applications/getCompanyApplicationsByJobId",
    async ({ jobId, params = {} }, { rejectWithValue }) => {
        try {
            let queryParams = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) => value !== undefined && value !== null && value !== ""
                )
            );
            queryParams.job_id = jobId;
            const response = await api.get(`${companyApiBaseUrl}/list`, {
                params: queryParams,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const getCompanyApplicationDetail = createAsyncThunk(
    "applications/getCompanyApplicationDetail",
    async (id, { rejectWithValue }) => {
        try {
            const response = await api.get(`${companyApiBaseUrl}/${id}`);
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const updateCompanyApplication = createAsyncThunk(
    "applications/updateCompanyApplication",
    async ({ id, data = {} }, { rejectWithValue }) => {
        try {
            const ApplicationData = Object.fromEntries(
                Object.entries(data).filter(
                    ([, value]) => value !== undefined && value !== null
                )
            )
            const response = await api.put(`${companyApiBaseUrl}/${id}`, ApplicationData, {
                withCredentials: true,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

const cleanParams = (params) =>
    Object.fromEntries(
        Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
    );

// Every application matching the filters, page by page (Kanban shows all of them, up to `max`).
// params: { job_id?, statuses?, keyword?, tag? }
export const getAllCompanyApplications = createAsyncThunk(
    "applications/getAllCompanyApplications",
    async ({ max = 600, ...params } = {}, { rejectWithValue }) => {
        try {
            const limit = 200;
            const all = [];
            let total = 0;
            for (let page = 1; all.length < max; page += 1) {
                const response = await api.get(`${companyApiBaseUrl}/list`, {
                    params: cleanParams({ ...params, page, limit }),
                });
                const batch = response.data?.data || [];
                total = response.data?.pagination?.total ?? batch.length;
                all.push(...batch);
                if (batch.length < limit || all.length >= total) break;
            }
            return { data: all.slice(0, max), pagination: { page: 1, limit: max, total } };
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

// Internal notes and tags on an application (employer only; never shown to the student).
export const applicationNotesApi = {
    list: async (applicationId) => (await api.get(`${companyApiBaseUrl}/${applicationId}/notes`)).data.data || [],
    create: async (applicationId, content) =>
        (await api.post(`${companyApiBaseUrl}/${applicationId}/notes`, { content })).data.data,
    remove: async (applicationId, noteId) => api.delete(`${companyApiBaseUrl}/${applicationId}/notes/${noteId}`),
    setTags: async (applicationId, tags) =>
        (await api.put(`${companyApiBaseUrl}/${applicationId}/tags`, { tags })).data.data?.tags || [],
    companyTags: async () => (await api.get(`${companyApiBaseUrl}/tags`)).data.data || [],
};

// Move several applications of my company to one status (Kanban multi-select).
// BE: PATCH /api/applications/company/bulk-status -> { data: { status, updated: number[], failed: [{ id, reason }] } }
export const bulkUpdateCompanyApplications = createAsyncThunk(
    "applications/bulkUpdateCompanyApplications",
    async ({ ids, data = {} }, { rejectWithValue }) => {
        try {
            const body = Object.fromEntries(
                Object.entries({ ...data, application_ids: ids }).filter(
                    ([, value]) => value !== undefined && value !== null
                )
            );
            const response = await api.patch(`${companyApiBaseUrl}/bulk-status`, body);
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

// Service applications for Students/Users
export const getApplications = createAsyncThunk(
    "applications/getApplications",
    async (params = {}, { rejectWithValue }) => {
        try {
            const queryParams = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) => value !== undefined && value !== null && value !== ""
                )
            );
            const response = await api.get(`${apiBaseUrl}/`, {
                params: queryParams
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const getApplicationDetail = createAsyncThunk(
    "applications/getApplicationDetail",
    async (id, { rejectWithValue }) => {
        try {
            const response = await api.get(`${apiBaseUrl}/${id}`);
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const createApplication = createAsyncThunk(
    "applications/createApplication",
    async (applicationData, { rejectWithValue }) => {
        try {
            const response = await api.post(`${apiBaseUrl}/`, applicationData, {
                withCredentials: true,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const updateApplication = createAsyncThunk(
    "applications/updateApplication",
    async ({ id, applicationData }, { rejectWithValue }) => {
        try {
            const response = await api.put(`${apiBaseUrl}/${id}`, applicationData, {
                withCredentials: true,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const getAdminApplications = createAsyncThunk(
    "applications/getAdminApplications",
    async (params = {}, { rejectWithValue }) => {
        try {
            const queryParams = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) => value !== undefined && value !== null && value !== ""
                )
            );
            const response = await api.get(`${adminApiBaseUrl}/list`, {
                params: queryParams,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const getAdminApplicationsByJobId = createAsyncThunk(
    "applications/getAdminApplicationsByJobId",
    async ({ jobId, params = {} }, { rejectWithValue }) => {
        try {
            let queryParams = Object.fromEntries(
                Object.entries(params).filter(
                    ([, value]) => value !== undefined && value !== null && value !== ""
                )
            );
            queryParams.job_id = jobId;
            const response = await api.get(`${adminApiBaseUrl}/list`, {
                params: queryParams,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

export const scoreApplication = createAsyncThunk(
    "applications/scoreApplication",
    async (params, { rejectWithValue }) => {
        try {
            const id = typeof params === 'object' ? params.id : params;
            const forceRefresh = typeof params === 'object' ? params.forceRefresh : false;
            const url = forceRefresh ? `${apiBaseUrl}/${id}/score?forceRefresh=true` : `${apiBaseUrl}/${id}/score`;
            
            const response = await api.get(url, {
                withCredentials: true,
            });
            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || "Something went wrong");
        }
    }
);

const initialState = {
    application: null,
    applications: [],
    applicationsByJobId: [],
    pagination: null,
    paginationByJobId: null,
    status: "idle",
    error: null,
    scoreResult: null,
    isScoring: false,
};

const applicationsSlice = createSlice({
    name: "applications",
    initialState,
    reducers: {
        clearScoreResult: (state) => {
            state.scoreResult = null;
            state.isScoring = false;
        }
    },
    extraReducers: (builder) => {
        builder
            .addCase(getCompanyApplications.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(getCompanyApplications.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.applications = action.payload.data || [];
                state.pagination = action.payload.pagination || null;
            })
            .addCase(getCompanyApplications.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch applications";
            })
            .addCase(getCompanyApplicationsByJobId.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(getCompanyApplicationsByJobId.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.applicationsByJobId = action.payload.data || [];
                state.paginationByJobId = action.payload.pagination || null;
            })
            .addCase(getCompanyApplicationsByJobId.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch applications";
            })
            .addCase(getCompanyApplicationDetail.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(getCompanyApplicationDetail.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.application = action.payload.data || null;
            })
            .addCase(getCompanyApplicationDetail.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch application detail";
            })
            .addCase(updateCompanyApplication.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(updateCompanyApplication.fulfilled, (state, action) => {
                state.status = "succeeded";
                const index = state.applications.findIndex(app => app.id === action.payload.data.id);
                if (index !== -1) {
                    // Merge so list-only fields (full_name, job, cv_score...) survive if the update response omits them.
                    state.applications[index] = { ...state.applications[index], ...action.payload.data };
                }
                state.application = action.payload.data;
            })
            .addCase(getAllCompanyApplications.fulfilled, (state, action) => {
                state.applications = action.payload.data || [];
                state.pagination = action.payload.pagination || null;
            })
            // No "loading" status here: the board stays on screen while the change is saved.
            .addCase(bulkUpdateCompanyApplications.fulfilled, (state, action) => {
                const { status, updated = [] } = action.payload.data || {};
                const updatedIds = new Set(updated);
                state.applications = state.applications.map((app) =>
                    updatedIds.has(app.id) ? { ...app, status } : app
                );
            })
            .addCase(updateCompanyApplication.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to update application";
            })
            .addCase(getApplications.pending, (state) => {
                state.status = "loading";
                state.error = null;
                state.pagination = null;
            })
            .addCase(getApplications.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.applications = action.payload.data || [];
                state.pagination = action.payload.pagination || null;
            })
            .addCase(getApplications.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch applications";
                state.pagination = null;
            })
            .addCase(getApplicationDetail.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(getApplicationDetail.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.application = action.payload.data || null;
            })
            .addCase(getApplicationDetail.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch application detail";
            })
            .addCase(createApplication.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(createApplication.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.applications.push(action.payload.data);
            })
            .addCase(createApplication.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to create application";
            })
            .addCase(updateApplication.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(updateApplication.fulfilled, (state, action) => {
                state.status = "succeeded";
                const index = state.applications.findIndex(app => app.id === action.payload.data.id);
                if (index !== -1) {
                    state.applications[index] = action.payload.data;
                }
            })
            .addCase(updateApplication.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to update application";
            })
            .addCase(getAdminApplications.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(getAdminApplications.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.applications = action.payload.data || [];
                state.pagination = action.payload.pagination || null;
            })
            .addCase(getAdminApplications.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch applications";
            })
            .addCase(getAdminApplicationsByJobId.pending, (state) => {
                state.status = "loading";
                state.error = null;
            })
            .addCase(getAdminApplicationsByJobId.fulfilled, (state, action) => {
                state.status = "succeeded";
                state.applicationsByJobId = action.payload.data || [];
                state.paginationByJobId = action.payload.pagination || null;
            })
            .addCase(getAdminApplicationsByJobId.rejected, (state, action) => {
                state.status = "failed";
                state.error = action.payload || "Failed to fetch applications";
            })
            .addCase(scoreApplication.pending, (state) => {
                state.isScoring = true;
                state.error = null;
            })
            .addCase(scoreApplication.fulfilled, (state, action) => {
                state.isScoring = false;
                state.scoreResult = action.payload.data;
            })
            .addCase(scoreApplication.rejected, (state, action) => {
                state.isScoring = false;
                state.error = action.payload || "Failed to score application";
            });
    },
});

export const { clearScoreResult } = applicationsSlice.actions;
export default applicationsSlice.reducer;