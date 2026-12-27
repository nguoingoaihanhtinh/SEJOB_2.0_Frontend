import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import api from "../AxiosInstance";
import { streamChatbotMessage } from "./chatbotStream";

const apiBaseUrl = "/api/chatbot";

let activeStreamController = null;

export function stopAgentStream() {
  if (activeStreamController) {
    activeStreamController.abort();
    activeStreamController = null;
  }
}

export const sendChatMessage = createAsyncThunk(
  "chatbot/sendMessage",
  async ({ message, history = [], sessionId = null, pageContext = null }, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const authToken = state.auth?.token;

      const payload = { message, history };
      if (sessionId) payload.sessionId = sessionId;
      if (pageContext) payload.pageContext = pageContext;

      const response = await api.post(`${apiBaseUrl}/chat`, payload, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to send message");
    }
  },
);

export const sendAgentMessageStream = createAsyncThunk(
  "chatbot/sendAgentMessageStream",
  async ({ message, pageContext = null }, { dispatch, getState, rejectWithValue }) => {
    const trimmed = String(message ?? "").trim();
    if (!trimmed) return null;

    stopAgentStream();
    const controller = new AbortController();
    activeStreamController = controller;

    const state = getState();
    const authToken = state.auth?.token || null;
    const sessionId = state.chatbot?.sessionId || null;
    const history = (state.chatbot?.messages || []).slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    dispatch(addMessage({ role: "user", content: trimmed }));
    dispatch(startAssistantMessage());

    let receivedDone = false;
    let receivedError = false;

    try {
      await streamChatbotMessage({
        message: trimmed,
        history,
        sessionId,
        pageContext,
        authToken,
        signal: controller.signal,
        onEvent: (event) => {
          if (!event?.type) return;
          switch (event.type) {
            case "tool_start":
              dispatch(setActiveTool({ tool: event.tool, label: event.label || event.tool }));
              break;
            case "tool_end":
              dispatch(clearActiveTool(event.tool));
              break;
            case "delta":
              dispatch(appendMessageToken(event.text || ""));
              break;
            case "blocks":
              dispatch(setMessageBlocks(event.blocks || []));
              break;
            case "suggestions":
              dispatch(setSuggestions(event.suggestions || []));
              break;
            case "done":
              receivedDone = true;
              dispatch(
                finishStreaming({
                  sessionId: event.sessionId ?? null,
                  source: event.source || "agent",
                  toolTraces: event.toolTraces || [],
                }),
              );
              break;
            case "error":
              receivedError = true;
              dispatch(setStreamError(event.message || "Streaming error"));
              break;
            default:
              break;
          }
        },
      });

      if (activeStreamController === controller) {
        activeStreamController = null;
      }
      if (!receivedDone && !receivedError) {
        dispatch(finishStreaming({}));
      }
      return true;
    } catch (error) {
      if (activeStreamController === controller) {
        activeStreamController = null;
      }
      if (error?.name === "AbortError") {
        dispatch(abortStreaming());
        return null;
      }
      const msg = error?.message || "Failed to stream response";
      dispatch(setStreamError(msg));
      return rejectWithValue(msg);
    }
  },
);

export const fetchChatSessions = createAsyncThunk(
  "chatbot/fetchSessions",
  async ({ limit = 20, offset = 0 } = {}, { rejectWithValue, getState }) => {
    try {
      const authToken = getState().auth?.token;
      const response = await api.get(`${apiBaseUrl}/sessions`, {
        params: { limit, offset },
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to load sessions");
    }
  },
);

export const loadSessionMessages = createAsyncThunk(
  "chatbot/loadSessionMessages",
  async (sessionId, { rejectWithValue, getState }) => {
    try {
      const authToken = getState().auth?.token;
      const response = await api.get(`${apiBaseUrl}/sessions/${sessionId}/messages`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to load session messages");
    }
  },
);

export const deleteChatSession = createAsyncThunk(
  "chatbot/deleteSession",
  async (sessionId, { rejectWithValue, getState }) => {
    try {
      const authToken = getState().auth?.token;
      await api.delete(`${apiBaseUrl}/sessions/${sessionId}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      return sessionId;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to delete session");
    }
  },
);

export const getChatSuggestions = createAsyncThunk(
  "chatbot/getSuggestions",
  async ({ input = "" }, { rejectWithValue, getState }) => {
    try {
      const state = getState();
      const authToken = state.auth?.token;

      const response = await api.get(`${apiBaseUrl}/suggestions`, {
        params: { input },
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data?.message || "Failed to get suggestions");
    }
  },
);

export const getFAQs = createAsyncThunk("chatbot/getFAQs", async (role, { rejectWithValue }) => {
  try {
    const response = await api.get(`${apiBaseUrl}/faqs`, {
      params: { role },
    });
    return response.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || "Failed to get FAQs");
  }
});

export const getFAQById = createAsyncThunk("chatbot/getFAQById", async (id, { rejectWithValue }) => {
  try {
    const response = await api.get(`${apiBaseUrl}/faqs/${id}`);
    return response.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || "FAQ not found");
  }
});

const initialState = {
  messages: [],
  suggestions: [],
  faqs: [],
  selectedFaq: null,
  status: "idle",
  error: null,
  isOpen: false,
  isTyping: false,
  isStreaming: false,
  activeTools: [],
  sessionId: null,
  sessions: [],
  isLoadingSessions: false,
};

const getLastAssistantMessage = (messages) => {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "assistant") {
      return messages[i];
    }
  }
  return null;
};

const chatbotSlice = createSlice({
  name: "chatbot",
  initialState,
  reducers: {
    toggleChatbot: (state) => {
      state.isOpen = !state.isOpen;
    },
    openChatbot: (state) => {
      state.isOpen = true;
    },
    closeChatbot: (state) => {
      state.isOpen = false;
    },
    addMessage: (state, action) => {
      state.messages.push(action.payload);
    },
    clearMessages: (state) => {
      state.messages = [];
    },
    resetChatbotForAuthChange: (state) => {
      state.messages = [];
      state.sessionId = null;
      state.sessions = [];
      state.suggestions = [];
      state.activeTools = [];
      state.isStreaming = false;
      state.isTyping = false;
      state.error = null;
      state.status = "idle";
      state.isOpen = false;
    },
    startNewSession: (state) => {
      stopAgentStream();
      state.messages = [];
      state.sessionId = null;
      state.activeTools = [];
      state.isStreaming = false;
      state.isTyping = false;
      state.error = null;
      state.status = "idle";
    },
    setTyping: (state, action) => {
      state.isTyping = action.payload;
    },
    startAssistantMessage: (state) => {
      state.isStreaming = true;
      state.isTyping = true;
      state.status = "loading";
      state.error = null;
      state.activeTools = [];
      state.messages.push({
        role: "assistant",
        content: "",
        blocks: [],
        toolTraces: [],
        source: "agent",
      });
    },
    appendMessageToken: (state, action) => {
      const last = getLastAssistantMessage(state.messages);
      if (last) {
        last.content += action.payload;
      }
      state.isTyping = false;
    },
    setMessageBlocks: (state, action) => {
      const last = getLastAssistantMessage(state.messages);
      if (last) {
        last.blocks = action.payload;
      }
    },
    setActiveTool: (state, action) => {
      const exists = state.activeTools.some((t) => t.tool === action.payload.tool);
      if (!exists) {
        state.activeTools.push(action.payload);
      }
    },
    clearActiveTool: (state, action) => {
      state.activeTools = state.activeTools.filter((t) => t.tool !== action.payload);
    },
    setSuggestions: (state, action) => {
      state.suggestions = action.payload;
    },
    finishStreaming: (state, action) => {
      const { sessionId, source, toolTraces } = action.payload || {};
      if (sessionId) {
        state.sessionId = sessionId;
      }
      const last = getLastAssistantMessage(state.messages);
      if (last) {
        if (source) last.source = source;
        if (Array.isArray(toolTraces) && toolTraces.length > 0) {
          last.toolTraces = toolTraces;
        }
        if (!last.content && (!last.blocks || last.blocks.length === 0)) {
          last.content = "Xin lỗi, SEBot chưa nhận được phản hồi từ hệ thống AI. Vui lòng thử lại.";
          last.source = "fallback";
        }
      }
      state.isStreaming = false;
      state.isTyping = false;
      state.activeTools = [];
      state.status = "succeeded";
    },
    abortStreaming: (state) => {
      state.isStreaming = false;
      state.isTyping = false;
      state.activeTools = [];
      state.status = "idle";
      const last = getLastAssistantMessage(state.messages);
      if (last && !last.content && (!last.blocks || last.blocks.length === 0)) {
        state.messages.pop();
      }
    },
    setStreamError: (state, action) => {
      state.error = action.payload;
      state.isStreaming = false;
      state.isTyping = false;
      state.activeTools = [];
      state.status = "failed";
      const last = getLastAssistantMessage(state.messages);
      if (last && !last.content) {
        last.content = action.payload || "Something went wrong. Please try again.";
        last.source = "fallback";
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendChatMessage.pending, (state) => {
        state.status = "loading";
        state.error = null;
        state.isTyping = true;
      })
      .addCase(sendChatMessage.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.isTyping = false;
        if (action.payload?.data) {
          state.suggestions = action.payload.data.suggestions || [];
          if (action.payload.data.sessionId) {
            state.sessionId = action.payload.data.sessionId;
          }
        }
      })
      .addCase(sendChatMessage.rejected, (state, action) => {
        state.status = "failed";
        state.isTyping = false;
        state.error = action.payload;
      })

      .addCase(fetchChatSessions.pending, (state) => {
        state.isLoadingSessions = true;
      })
      .addCase(fetchChatSessions.fulfilled, (state, action) => {
        state.isLoadingSessions = false;
        state.sessions = action.payload?.data || [];
      })
      .addCase(fetchChatSessions.rejected, (state) => {
        state.isLoadingSessions = false;
      })

      .addCase(loadSessionMessages.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(loadSessionMessages.fulfilled, (state, action) => {
        state.status = "succeeded";
        const data = action.payload?.data;
        if (data?.session?.id) {
          state.sessionId = data.session.id;
        }
        state.messages = (data?.messages || []).map((m) => ({
          role: m.role,
          content: m.content,
          blocks: Array.isArray(m.blocks) ? m.blocks : [],
          toolTraces: Array.isArray(m.tool_traces) ? m.tool_traces : [],
          source: m.source || null,
        }));
        state.activeTools = [];
        state.isStreaming = false;
        state.isTyping = false;
      })
      .addCase(loadSessionMessages.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      .addCase(deleteChatSession.fulfilled, (state, action) => {
        const deletedId = action.payload;
        state.sessions = state.sessions.filter((s) => s.id !== deletedId);
        if (state.sessionId === deletedId) {
          state.sessionId = null;
          state.messages = [];
        }
      })

      .addCase(getChatSuggestions.pending, (state) => {
        state.error = null;
      })
      .addCase(getChatSuggestions.fulfilled, (state, action) => {
        state.suggestions = action.payload?.data || [];
      })
      .addCase(getChatSuggestions.rejected, (state, action) => {
        state.error = action.payload;
      })

      .addCase(getFAQs.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(getFAQs.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.faqs = action.payload?.data || [];
      })
      .addCase(getFAQs.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })

      .addCase(getFAQById.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(getFAQById.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.selectedFaq = action.payload?.data || null;
      })
      .addCase(getFAQById.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.payload;
      })
      .addMatcher(
        (action) =>
          action.type === "auth/logout/fulfilled" ||
          action.type === "auth/loginWithEmail/fulfilled" ||
          (action.type === "auth/getMe/rejected" &&
            (action.payload === "Token expired" ||
              (typeof action.payload === "string" && action.payload.includes("401")))),
        (state) => {
          state.messages = [];
          state.sessionId = null;
          state.sessions = [];
          state.suggestions = [];
          state.activeTools = [];
          state.isStreaming = false;
          state.isTyping = false;
          state.error = null;
          state.status = "idle";
          state.isOpen = false;
        },
      );
  },
});

export const {
  toggleChatbot,
  openChatbot,
  closeChatbot,
  addMessage,
  clearMessages,
  resetChatbotForAuthChange,
  startNewSession,
  setTyping,
  startAssistantMessage,
  appendMessageToken,
  setMessageBlocks,
  setActiveTool,
  clearActiveTool,
  setSuggestions,
  finishStreaming,
  abortStreaming,
  setStreamError,
} = chatbotSlice.actions;

export default chatbotSlice.reducer;
