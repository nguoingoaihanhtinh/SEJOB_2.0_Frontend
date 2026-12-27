import React, { useState, useRef, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Send,
  Square,
  X,
  Bot,
  User,
  Sparkles,
  Minimize2,
  Maximize2,
  PanelRightOpen,
  PanelRightClose,
  Plus,
  History,
  Trash2,
  Loader2,
  Compass,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  sendAgentMessageStream,
  stopAgentStream,
  fetchChatSessions,
  loadSessionMessages,
  deleteChatSession,
  toggleChatbot,
  closeChatbot,
  startNewSession,
  getChatSuggestions,
} from "@/modules";
import { Role } from "@/lib/enums";
import MessageContent from "./MessageContent";
import ToolStatusBadge, { ToolTraceSummary } from "./ToolStatusBadge";
import ChatRichBlocks from "./cards/ChatRichBlocks";

const STARTER_PROMPTS = {
  Guest: [
    "Tìm việc thực tập Backend NodeJS tại TP.HCM",
    "Đăng nhập bằng email trường UIT như thế nào?",
    "SEJobs hoạt động như thế nào?",
  ],
  Student: [
    "Gợi ý việc làm phù hợp với hồ sơ của tôi",
    "Đơn ứng tuyển của tôi đang ở trạng thái nào?",
    "Phân tích điểm mạnh yếu & kỹ năng tôi cần bổ sung",
  ],
  Employer: [
    "Thống kê hiệu quả tuyển dụng 30 ngày qua",
    "Lọc top 5 ứng viên có điểm AI cao nhất",
    "Quy trình duyệt tin cho công ty đã xác minh?",
  ],
  Admin: [
    "Tìm việc làm đang mở trên SEJobs",
    "Cách hệ thống AI chấm điểm CV hoạt động?",
    "Quy trình duyệt tin & công ty đã xác minh?",
  ],
};

function parsePageContext(pathname, search) {
  const ctx = { path: pathname };
  const params = new URLSearchParams(search);
  const queryJobId = Number(params.get("id") || params.get("jobId"));
  const jobPathMatch = pathname.match(/^\/(?:job|edit-job)\/(\d+)/);
  const appPathMatch = pathname.match(/^\/applicants\/(\d+)/);

  if (pathname === "/job" || pathname.startsWith("/job/") || pathname.startsWith("/edit-job/")) {
    if (Number.isInteger(queryJobId) && queryJobId > 0) {
      ctx.currentJobId = queryJobId;
    } else if (jobPathMatch) {
      ctx.currentJobId = Number(jobPathMatch[1]);
    }
  } else if (appPathMatch) {
    ctx.currentApplicationId = Number(appPathMatch[1]);
  }

  return ctx;
}

export default function ChatbotWidget() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const location = useLocation();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const [inputValue, setInputValue] = useState("");
  const [isMinimized, setIsMinimized] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const {
    isOpen,
    messages,
    suggestions,
    isTyping,
    isStreaming,
    activeTools,
    sessionId,
    sessions,
    isLoadingSessions,
  } = useSelector((state) => state.chatbot);
  const user = useSelector((state) => state.auth.user);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);

  const authIdentity = isAuthenticated ? String(user?.user_id ?? "") : "guest";
  const prevAuthRef = useRef(authIdentity);

  useEffect(() => {
    if (prevAuthRef.current !== authIdentity) {
      stopAgentStream();
      prevAuthRef.current = authIdentity;
    }
  }, [authIdentity]);

  const userRole = useMemo(() => {
    if (!isAuthenticated) return "Guest";
    const role = user?.role?.toLowerCase();
    if (role === Role.ADMIN.toLowerCase()) return "Admin";
    if (role === Role.EMPLOYER.toLowerCase()) return "Employer";
    if (role === Role.STUDENT.toLowerCase()) return "Student";
    return "Guest";
  }, [isAuthenticated, user?.role]);

  const pageContext = useMemo(
    () => parsePageContext(location.pathname, location.search),
    [location.pathname, location.search],
  );

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, activeTools, isTyping]);

  useEffect(() => {
    if (isOpen && !isMinimized && !showHistory && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, isMinimized, showHistory]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      dispatch(getChatSuggestions({ input: "" }));
    }
  }, [isOpen, messages.length, dispatch]);

  useEffect(() => {
    if (!isOpen || isMinimized || showHistory || !inputValue.trim()) return;
    const timer = setTimeout(() => {
      dispatch(getChatSuggestions({ input: inputValue }));
    }, 350);
    return () => clearTimeout(timer);
  }, [inputValue, isOpen, isMinimized, showHistory, dispatch]);

  const handleSendMessage = (rawMessage = inputValue) => {
    const trimmed = String(rawMessage ?? "").trim();
    if (!trimmed || isStreaming) return;
    setInputValue("");
    setShowHistory(false);
    dispatch(sendAgentMessageStream({ message: trimmed, pageContext }));
  };

  const handleAnalyzeJob = (jobId, jobTitle) => {
    if (isStreaming) return;
    const prompt = t("chatbot.analyzeJobPrompt", {
      jobTitle: jobTitle || `#${jobId}`,
      defaultValue: `Phân tích độ phù hợp CV của tôi với vị trí "${jobTitle || `#${jobId}`}" (Job #${jobId})`,
    });
    dispatch(
      sendAgentMessageStream({
        message: prompt,
        pageContext: { ...pageContext, currentJobId: jobId },
      }),
    );
  };

  const handleToggleHistory = () => {
    const next = !showHistory;
    setShowHistory(next);
    if (next && isAuthenticated) {
      dispatch(fetchChatSessions());
    }
  };

  const handleSelectSession = (id) => {
    dispatch(loadSessionMessages(id));
    setShowHistory(false);
  };

  const handleDeleteSession = (e, id) => {
    e.stopPropagation();
    dispatch(deleteChatSession(id));
  };

  const handleNewChat = () => {
    dispatch(startNewSession());
    setShowHistory(false);
    setInputValue("");
  };

  const handleToggleOpen = () => {
    if (isMinimized) setIsMinimized(false);
    dispatch(toggleChatbot());
  };

  const handleClose = () => {
    dispatch(closeChatbot());
    setIsMinimized(false);
    setShowHistory(false);
  };

  const starterPrompts = STARTER_PROMPTS[userRole] || STARTER_PROMPTS.Guest;
  const hasEntityContext = Boolean(pageContext.currentJobId || pageContext.currentApplicationId);

  const panelWidth = isMinimized ? 280 : isExpanded ? 560 : 380;

  return (
    <>
      {/* Floating SEBot toggle button — positioned above ChatManager so they never overlap */}
      <motion.div
        className="fixed bottom-24 right-6 z-[110]"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {!isOpen && (
          <motion.button
            type="button"
            onClick={handleToggleOpen}
            className="relative w-14 h-14 bg-gradient-to-br from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:shadow-xl border-2 border-white"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.94 }}
            title="SEBot AI"
          >
            <Bot className="w-7 h-7" />
            {messages.length === 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-300 opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-indigo-400 border-2 border-white" />
              </span>
            )}
          </motion.button>
        )}

        <AnimatePresence>
          {isHovered && !isOpen && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="absolute bottom-full right-0 mb-2 px-3 py-1.5 bg-gray-900 text-white text-xs rounded-lg whitespace-nowrap shadow-lg"
            >
              {t("chatbot.tooltip", "Chat with SEBot AI")}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="fixed bottom-24 right-6 z-[110] flex flex-col bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-200 max-w-[calc(100vw-2rem)]"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            style={{
              width: `${panelWidth}px`,
              height: isMinimized ? "auto" : isExpanded ? "640px" : "540px",
              maxHeight: "calc(100vh - 7.5rem)",
            }}
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-3 py-2.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-white text-sm">SEBot</h3>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/20 text-white font-medium">
                      {userRole}
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-100 truncate">
                    {t("chatbot.subtitle", "Agentic AI Assistant")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {!isMinimized && (
                  <>
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="p-1.5 hover:bg-white/20 rounded-lg transition-colors text-white"
                      title={t("chatbot.newChat", "New chat")}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    {isAuthenticated && (
                      <button
                        type="button"
                        onClick={handleToggleHistory}
                        className={`p-1.5 rounded-lg transition-colors text-white ${
                          showHistory ? "bg-white/25" : "hover:bg-white/20"
                        }`}
                        title={t("chatbot.history", "History")}
                      >
                        <History className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsExpanded((prev) => !prev)}
                      className="p-1.5 hover:bg-white/20 rounded-lg transition-colors text-white hidden sm:inline-flex"
                      title={
                        isExpanded
                          ? t("chatbot.collapse", "Compact view")
                          : t("chatbot.expand", "Expand view")
                      }
                    >
                      {isExpanded ? (
                        <PanelRightClose className="w-4 h-4" />
                      ) : (
                        <PanelRightOpen className="w-4 h-4" />
                      )}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsMinimized((prev) => !prev)}
                  className="p-1.5 hover:bg-white/20 rounded-lg transition-colors text-white"
                  title={isMinimized ? t("chatbot.restore", "Expand") : t("chatbot.minimize", "Minimize")}
                >
                  {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-1.5 hover:bg-white/20 rounded-lg transition-colors text-white"
                  title={t("chatbot.close", "Close")}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isMinimized && (
              <>
                {/* Active page context pill */}
                {hasEntityContext && !showHistory && (
                  <div className="px-3 py-1.5 bg-indigo-50 border-b border-indigo-100 flex items-center gap-1.5 text-[11px] text-indigo-700">
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {pageContext.currentJobId
                        ? t("chatbot.contextJob", {
                            id: pageContext.currentJobId,
                            defaultValue: `Context: Job #${pageContext.currentJobId}`,
                          })
                        : t("chatbot.contextApplication", {
                            id: pageContext.currentApplicationId,
                            defaultValue: `Context: Application #${pageContext.currentApplicationId}`,
                          })}
                    </span>
                  </div>
                )}

                {/* History panel */}
                {showHistory ? (
                  <div className="flex-1 overflow-y-auto p-3 bg-gray-50 space-y-2">
                    <div className="flex items-center justify-between px-1 mb-1">
                      <p className="text-xs font-semibold text-gray-700">
                        {t("chatbot.savedSessions", "Conversation History")}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowHistory(false)}
                        className="text-[11px] text-indigo-600 hover:underline"
                      >
                        {t("chatbot.backToChat", "Back")}
                      </button>
                    </div>

                    {isLoadingSessions ? (
                      <div className="flex items-center justify-center py-10 text-gray-400">
                        <Loader2 className="w-5 h-5 animate-spin" />
                      </div>
                    ) : sessions.length === 0 ? (
                      <p className="text-xs text-gray-500 text-center py-10">
                        {t("chatbot.noSessions", "No saved conversations yet.")}
                      </p>
                    ) : (
                      sessions.map((s) => (
                        <div
                          key={s.id}
                          onClick={() => handleSelectSession(s.id)}
                          className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            sessionId === s.id
                              ? "bg-indigo-50 border-indigo-200"
                              : "bg-white border-gray-200 hover:border-indigo-200"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-gray-800 truncate">{s.title}</p>
                            <p className="text-[10px] text-gray-400 mt-0.5">
                              {new Date(s.updated_at).toLocaleString()}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSession(e, s.id)}
                            className="p-1 text-gray-400 hover:text-rose-600 rounded opacity-70 group-hover:opacity-100"
                            title={t("chatbot.deleteSession", "Delete")}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  /* Messages Area */
                  <div className="flex-1 overflow-y-auto p-3.5 bg-gray-50 space-y-3.5">
                    {messages.length === 0 ? (
                      <div className="space-y-3.5">
                        <div className="flex items-start gap-2.5">
                          <div className="w-7 h-7 bg-indigo-600 rounded-full flex items-center justify-center shrink-0">
                            <Bot className="w-4 h-4 text-white" />
                          </div>
                          <div className="bg-white rounded-2xl rounded-tl-sm p-3 shadow-sm border border-gray-200">
                            <p className="text-sm text-gray-800 leading-relaxed">
                              {t(
                                "chatbot.welcome",
                                "Hi! I'm SEBot. I can search live jobs, analyze your CV, check applications, or help recruiters compare candidates.",
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="pl-9 space-y-2">
                          <p className="text-[11px] text-gray-500 font-medium">
                            {t("chatbot.suggestedTopics", "Try asking:")}
                          </p>
                          <div className="flex flex-col gap-1.5">
                            {starterPrompts.map((prompt, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleSendMessage(prompt)}
                                className="text-left px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 text-xs rounded-xl hover:bg-indigo-50 transition-colors flex items-center gap-1.5"
                              >
                                <Sparkles className="w-3 h-3 shrink-0" />
                                <span>{prompt}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {messages.map((msg, index) => {
                          const isUser = msg.role === "user";
                          const isLastAssistant = !isUser && index === messages.length - 1;
                          return (
                            <div
                              key={index}
                              className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}
                            >
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                                  isUser ? "bg-emerald-600" : "bg-indigo-600"
                                }`}
                              >
                                {isUser ? (
                                  <User className="w-4 h-4 text-white" />
                                ) : (
                                  <Bot className="w-4 h-4 text-white" />
                                )}
                              </div>

                              <div
                                className={`rounded-2xl p-3 shadow-sm border min-w-0 ${
                                  isUser
                                    ? "max-w-[78%] bg-emerald-600 text-white border-emerald-700 rounded-tr-sm"
                                    : "max-w-[86%] bg-white text-gray-800 border-gray-200 rounded-tl-sm"
                                }`}
                              >
                                {isUser ? (
                                  <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                                ) : (
                                  <>
                                    {isLastAssistant && isStreaming && activeTools.length > 0 && (
                                      <ToolStatusBadge activeTools={activeTools} />
                                    )}

                                    {msg.content ? (
                                      <MessageContent content={msg.content} />
                                    ) : isLastAssistant && (isTyping || isStreaming) ? (
                                      <div className="flex gap-1 py-1">
                                        <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                                        <span
                                          className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                                          style={{ animationDelay: "0.1s" }}
                                        />
                                        <span
                                          className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                                          style={{ animationDelay: "0.2s" }}
                                        />
                                      </div>
                                    ) : null}

                                    <ChatRichBlocks
                                      blocks={msg.blocks}
                                      userRole={userRole}
                                      onAnalyzeJob={handleAnalyzeJob}
                                    />

                                    <ToolTraceSummary toolTraces={msg.toolTraces} />
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                )}

                {/* Input Area */}
                <div className="p-3 bg-white border-t border-gray-200 shrink-0">
                  {!showHistory && suggestions.length > 0 && inputValue.trim().length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {suggestions.slice(0, 3).map((s, idx) => (
                        <button
                          key={s.id || idx}
                          type="button"
                          onClick={() => handleSendMessage(s.question)}
                          className="px-2.5 py-1 bg-indigo-50 text-indigo-700 text-[11px] rounded-full hover:bg-indigo-100 transition-colors flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[200px]">{s.question}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder={t("chatbot.placeholder", "Ask SEBot anything...")}
                      className="flex-1 px-3.5 py-2 bg-gray-50 border border-gray-300 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      disabled={isStreaming}
                    />
                    {isStreaming ? (
                      <button
                        type="button"
                        onClick={stopAgentStream}
                        className="p-2 bg-rose-600 hover:bg-rose-700 text-white rounded-full transition-colors shrink-0"
                        title={t("chatbot.stop", "Stop generating")}
                      >
                        <Square className="w-4 h-4 fill-current" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendMessage()}
                        disabled={!inputValue.trim()}
                        className="p-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-full transition-colors shrink-0"
                        title={t("chatbot.send", "Send")}
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-400 text-center mt-1.5">
                    {t("chatbot.disclaimer", "Powered by Agentic AI • Verify important details")}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
