import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../AxiosInstance";

// BE: src/routes/job_invitations.route.ts
// Each invitation: { id, job_id, company_id, employer_id, student_user_id, message, status, responded_at, created_at,
//   jobs: { id, title, salary_from, salary_to, salary_text, status, job_deadline },
//   companies: { id, name, logo, website_url },
//   student: { user_id, first_name, last_name, email, avatar } }
const apiBaseUrl = "/api/invitations";

const errorMessage = (error) => error.response?.data?.message || error.message || "Something went wrong";

// Student: invitations sent to me. params: { status?, page?, limit? }
export const getMyInvitations = createAsyncThunk(
  "invitations/getMyInvitations",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await api.get(`${apiBaseUrl}/student`, { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

// Student: status = "accepted" | "declined".
export const respondInvitation = createAsyncThunk(
  "invitations/respondInvitation",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const response = await api.patch(`${apiBaseUrl}/${id}/respond`, { status });
      return response.data;
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

// Employer: invitations sent by my company. params: { job_id?, status?, page?, limit? }
export const getCompanyInvitations = createAsyncThunk(
  "invitations/getCompanyInvitations",
  async (params = {}, { rejectWithValue }) => {
    try {
      const response = await api.get(`${apiBaseUrl}/company`, { params });
      return response.data;
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

// Employer: invite a student (by their user id) to apply for a job.
export const createInvitation = createAsyncThunk(
  "invitations/createInvitation",
  async ({ jobId, studentUserId, message }, { rejectWithValue }) => {
    try {
      const body = { job_id: Number(jobId), student_user_id: studentUserId };
      if (message) body.message = message;
      const response = await api.post(apiBaseUrl, body);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

// Employer: cancel a pending invitation.
export const cancelInvitation = createAsyncThunk(
  "invitations/cancelInvitation",
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.delete(`${apiBaseUrl}/${id}`);
      return response.data;
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
);

const mergeUpdated = (list, updated) => list.map((i) => (i.id === updated?.id ? { ...i, ...updated } : i));

const initialState = {
  myInvitations: [],
  myPagination: null,
  myStatus: "idle",
  companyInvitations: [],
  companyPagination: null,
  companyStatus: "idle",
  sendStatus: "idle",
  respondingId: null,
  error: null,
};

const invitationSlice = createSlice({
  name: "invitations",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getMyInvitations.pending, (state) => {
        state.myStatus = "loading";
        state.error = null;
      })
      .addCase(getMyInvitations.fulfilled, (state, action) => {
        state.myStatus = "succeeded";
        state.myInvitations = action.payload.data || [];
        state.myPagination = action.payload.pagination || null;
      })
      .addCase(getMyInvitations.rejected, (state, action) => {
        state.myStatus = "failed";
        state.error = action.payload;
      })
      .addCase(respondInvitation.pending, (state, action) => {
        state.respondingId = action.meta.arg.id;
      })
      .addCase(respondInvitation.fulfilled, (state, action) => {
        state.respondingId = null;
        // The PATCH response has no joined job/company, so merge it into the item we already have.
        state.myInvitations = mergeUpdated(state.myInvitations, action.payload.data);
      })
      .addCase(respondInvitation.rejected, (state, action) => {
        state.respondingId = null;
        state.error = action.payload;
      })
      .addCase(getCompanyInvitations.pending, (state) => {
        state.companyStatus = "loading";
      })
      .addCase(getCompanyInvitations.fulfilled, (state, action) => {
        state.companyStatus = "succeeded";
        state.companyInvitations = action.payload.data || [];
        state.companyPagination = action.payload.pagination || null;
      })
      .addCase(getCompanyInvitations.rejected, (state, action) => {
        state.companyStatus = "failed";
        state.error = action.payload;
      })
      .addCase(createInvitation.pending, (state) => {
        state.sendStatus = "loading";
      })
      .addCase(createInvitation.fulfilled, (state, action) => {
        state.sendStatus = "succeeded";
        if (action.payload.data) state.companyInvitations = [action.payload.data, ...state.companyInvitations];
      })
      .addCase(createInvitation.rejected, (state, action) => {
        state.sendStatus = "failed";
        state.error = action.payload;
      })
      .addCase(cancelInvitation.fulfilled, (state, action) => {
        state.companyInvitations = mergeUpdated(state.companyInvitations, action.payload.data);
      });
  },
});

export default invitationSlice.reducer;
