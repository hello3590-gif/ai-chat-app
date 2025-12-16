"use client";

import { useState, useEffect, useRef } from "react";
import { Send, Bot, Trash2, Settings, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { ChatMessage } from "@/components/ChatMessage";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { McpToolToggle } from "@/components/mcp/tool-toggle";
import { ChatSession, Message } from "@/lib/chat/types";
import Link from "next/link";

export default function ChatPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [activeServerIds, setActiveServerIds] = useState<string[]>([]);

  // Load sessions from localStorage
  useEffect(() => {
    const savedSessions = localStorage.getItem("chat_sessions");
    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions);
        setSessions(parsed);
        // Load last session or create new
        const lastSessionId = localStorage.getItem("last_session_id");
        if (lastSessionId && parsed.find((s: ChatSession) => s.id === lastSessionId)) {
            setCurrentSessionId(lastSessionId);
        } else if (parsed.length > 0) {
            setCurrentSessionId(parsed[0].id);
        } else {
            handleNewSession();
        }
      } catch (e) {
        console.error("Failed to parse chat sessions:", e);
        handleNewSession();
      }
    } else {
        handleNewSession();
    }
  }, []);

  // Save sessions to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
        localStorage.setItem("chat_sessions", JSON.stringify(sessions));
    }
  }, [sessions]);

  // Save current session ID
  useEffect(() => {
    if (currentSessionId) {
        localStorage.setItem("last_session_id", currentSessionId);
    }
  }, [currentSessionId]);

  const getCurrentMessages = () => {
    return sessions.find(s => s.id === currentSessionId)?.messages || [];
  };

  const updateCurrentSession = (messages: Message[]) => {
    if (!currentSessionId) return;
    
    setSessions(prev => prev.map(session => {
        if (session.id === currentSessionId) {
            // Update title if it's the first user message
            let title = session.title;
            if (messages.length > 0 && session.messages.length === 0) {
                const firstUserMsg = messages.find(m => m.role === "user");
                if (firstUserMsg) {
                    title = firstUserMsg.text.slice(0, 30) + (firstUserMsg.text.length > 30 ? "..." : "");
                }
            }
            return { ...session, messages, title };
        }
        return session;
    }));
  };

  const handleNewSession = () => {
    const newSession: ChatSession = {
        id: crypto.randomUUID(),
        title: "New Chat",
        messages: [],
        createdAt: Date.now(),
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("이 채팅방을 삭제하시겠습니까?")) return;
    
    setSessions(prev => {
        const newSessions = prev.filter(s => s.id !== id);
        if (currentSessionId === id) {
            setCurrentSessionId(newSessions[0]?.id || null);
            if (newSessions.length === 0) {
                // If all deleted, create new one immediately
                setTimeout(handleNewSession, 0);
            }
        }
        localStorage.setItem("chat_sessions", JSON.stringify(newSessions));
        return newSessions;
    });
  };

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [sessions, currentSessionId]);

  const handleClearHistory = () => {
    if (confirm("현재 채팅방의 대화 내역을 모두 삭제하시겠습니까?")) {
      updateCurrentSession([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const inputValue = inputRef.current?.value.trim();
    if (!inputValue || isLoading || !currentSessionId) return;

    const currentMessages = getCurrentMessages();
    const userMessage: Message = { role: "user", text: inputValue };
    const newMessages = [...currentMessages, userMessage];
    
    updateCurrentSession(newMessages);
    if (inputRef.current) inputRef.current.value = "";
    setIsLoading(true);

    try {
      // Add placeholder
      // 중요: 서버로 보내는 메시지 배열에는 placeholder를 포함하지 않음
      const messagesWithPlaceholder = [...newMessages, { role: "model" as const, text: "" }];
      updateCurrentSession(messagesWithPlaceholder);

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        // newMessages만 전송 (placeholder 제외)
        body: JSON.stringify({ 
          messages: newMessages,
          activeServerIds: activeServerIds.length > 0 ? activeServerIds : undefined
        }),
      });

      if (!response.ok) {
        // Try to read error message from response
        let errorMessage = `Error: ${response.status}`;
        try {
          const errorData = await response.json();
          if (errorData.error) {
            errorMessage = errorData.error;
            if (errorData.details && process.env.NODE_ENV === 'development') {
              console.error("Server error details:", errorData.details);
            }
          }
        } catch (e) {
          // If response is not JSON, use status text
          const statusText = response.statusText;
          if (statusText) {
            errorMessage = `${response.status}: ${statusText}`;
          }
        }
        throw new Error(errorMessage);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader available");

      const decoder = new TextDecoder();
      let modelText = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          modelText += chunk;

          // Update the last message
          setSessions(prev => prev.map(session => {
              if (session.id === currentSessionId) {
                  const updatedMsgs = [...session.messages];
                  const lastMsg = updatedMsgs[updatedMsgs.length - 1];
                  if (lastMsg.role === "model") {
                      lastMsg.text = modelText;
                  }
                  return { ...session, messages: updatedMsgs };
              }
              return session;
          }));
        }
      } catch (streamError: unknown) {
        console.error("Stream read error:", streamError);
        const errorMsg = streamError instanceof Error ? streamError.message : String(streamError);
        throw new Error(`스트림 읽기 오류: ${errorMsg}`);
      }
    } catch (error: unknown) {
      console.error("Chat error:", error);
      
      let errorMessage = "오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      if (errorMsg.includes("429")) {
        errorMessage = "⚠️ API 할당량을 초과했습니다. 새 API 키를 발급받거나 잠시 후 다시 시도해주세요.";
      } else if (errorMsg.includes("401") || errorMsg.includes("403")) {
        errorMessage = "🔑 API 키가 유효하지 않습니다. 환경 변수를 확인해주세요.";
      } else if (errorMsg.includes("500")) {
        errorMessage = "❌ 서버 오류가 발생했습니다. 콘솔 로그를 확인해주세요.";
      }
      
      setSessions(prev => prev.map(session => {
          if (session.id === currentSessionId) {
              const updatedMsgs = [...session.messages];
              const lastMsg = updatedMsgs[updatedMsgs.length - 1];
              if (lastMsg?.role === "model" && lastMsg.text === "") {
                  lastMsg.text = errorMessage;
              } else {
                  updatedMsgs.push({ role: "model", text: errorMessage });
              }
              return { ...session, messages: updatedMsgs };
          }
          return session;
      }));
    } finally {
      setIsLoading(false);
    }
  };

  const currentMessages = getCurrentMessages();

  return (
    <div className="flex h-screen bg-zinc-50 dark:bg-zinc-950 overflow-hidden">
      <ChatSidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={(id) => {
            setCurrentSessionId(id);
            if (window.innerWidth < 768) setIsSidebarOpen(false);
        }}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      <div className="flex-1 flex flex-col h-full min-w-0 transition-all duration-300">
        {/* Header */}
        <header className="flex items-center justify-between px-4 py-3 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shadow-sm z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 -ml-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md md:block hidden"
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 -ml-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md md:hidden block"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <Bot className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              <h1 className="text-lg font-bold tracking-tight truncate">
                {sessions.find(s => s.id === currentSessionId)?.title || "AI Chat"}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <McpToolToggle 
              selectedServerIds={activeServerIds}
              onSelectionChange={setActiveServerIds}
            />
            <Link
              href="/mcp"
              className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition-colors"
              title="MCP 서버 관리"
            >
              <Settings className="w-5 h-5" />
            </Link>
            <button
              onClick={handleClearHistory}
              className="p-2 text-zinc-500 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition-colors"
              title="현재 대화 지우기"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Chat Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 scroll-smooth">
          {currentMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-zinc-400 dark:text-zinc-600 space-y-4">
              <Bot className="w-12 h-12 mb-2 opacity-50" />
              <p className="text-lg font-medium">무엇을 도와드릴까요?</p>
              <p className="text-sm">Gemini와 대화를 시작해보세요.</p>
            </div>
          ) : (
            currentMessages.map((msg, idx) => (
              <ChatMessage
                key={idx}
                role={msg.role}
                text={msg.text}
                isLast={idx === currentMessages.length - 1}
                isLoading={isLoading}
              />
            ))
          )}
          <div ref={messagesEndRef} />
        </main>

        {/* Input Area */}
        <footer className="bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 p-4 pb-6 md:p-6">
          <form
            onSubmit={handleSubmit}
            className="max-w-3xl mx-auto relative flex items-center gap-2"
          >
            <input
              type="text"
              ref={inputRef}
              placeholder="메시지를 입력하세요..."
              className="flex-1 px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              disabled={isLoading}
              autoFocus
            />
            <button
              type="submit"
              disabled={isLoading}
              className="p-3 rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          <div className="text-center mt-2">
            <p className="text-xs text-zinc-400 dark:text-zinc-600">
              Powered by Google Gemini
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
