import { BE_ENPOINT, PUBLIC_ENPOINT } from "src/settings/localVar";

const getBaseUrl = () =>
  import.meta.env.MODE === "production" ? PUBLIC_ENPOINT : BE_ENPOINT;

/**
 * Stream responses from POST /api/chatbot/chat/stream using fetch + ReadableStream.
 * Passes credentials: "include" so the HttpOnly access_token cookie is sent automatically.
 */
export async function streamChatbotMessage({
  message,
  history = [],
  sessionId = null,
  pageContext = null,
  authToken = null,
  signal,
  onEvent,
}) {
  const baseURL = getBaseUrl();
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    Accept: "text/event-stream",
    "ngrok-skip-browser-warning": "69420",
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const body = {
    message,
    history: history.map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content ?? ""),
    })),
  };

  if (sessionId) {
    body.sessionId = sessionId;
  }
  if (pageContext && (pageContext.currentJobId || pageContext.currentApplicationId || pageContext.path)) {
    body.pageContext = pageContext;
  }

  const response = await fetch(`${baseURL}/api/chatbot/chat/stream`, {
    method: "POST",
    credentials: "include",
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const json = await response.json();
      if (json?.message) errorMessage = json.message;
    } catch {
      // Ignore JSON parse errors on non-JSON responses
    }
    throw new Error(errorMessage);
  }

  if (!response.body) {
    throw new Error("Streaming is not supported by this browser.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const flushChunk = (rawFrame) => {
    const lines = rawFrame.split("\n");
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const jsonText = trimmed.slice(5).trim();
      if (!jsonText) continue;
      try {
        const parsed = JSON.parse(jsonText);
        onEvent?.(parsed);
      } catch {
        // Ignore malformed SSE lines safely
      }
    }
  };

  const STREAM_IDLE_TIMEOUT_MS = 45_000;

  const readWithIdleTimeout = () => {
    let timer;
    let onAbort;
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error("Máy chủ AI phản hồi quá lâu (timeout). Vui lòng thử lại."));
      }, STREAM_IDLE_TIMEOUT_MS);

      if (signal) {
        onAbort = () => {
          clearTimeout(timer);
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        };
        if (signal.aborted) {
          onAbort();
        } else {
          signal.addEventListener("abort", onAbort, { once: true });
        }
      }
    });

    return Promise.race([reader.read(), timeoutPromise]).finally(() => {
      clearTimeout(timer);
      if (signal && onAbort) {
        signal.removeEventListener("abort", onAbort);
      }
    });
  };

  try {
    while (true) {
      const { value, done } = await readWithIdleTimeout();
      if (done) break;

      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        flushChunk(frame);
        boundary = buffer.indexOf("\n\n");
      }
    }

    if (buffer.trim()) {
      flushChunk(buffer);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Reader may already be released on abort
    }
  }
}
