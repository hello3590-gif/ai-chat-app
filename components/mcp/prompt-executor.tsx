"use client";

import { useState, ReactNode } from "react";
import { McpPrompt, McpServerConfig } from "@/lib/mcp/types";
import { useMcp } from "@/components/mcp-provider";
import { MessageSquare, ChevronDown, ChevronRight, Loader2, CheckCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface PromptExecutorProps {
  prompts: McpPrompt[];
  configs: McpServerConfig[];
}

interface PromptArgument {
  name: string;
  description?: string;
  required?: boolean;
}

interface ExecutionResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

export function PromptExecutor({ prompts, configs }: PromptExecutorProps) {
  const { getPrompt } = useMcp();
  const [expandedPrompt, setExpandedPrompt] = useState<string | null>(null);
  const [argValues, setArgValues] = useState<Record<string, Record<string, string>>>({});
  const [results, setResults] = useState<Record<string, ExecutionResult>>({});
  const [loadingPrompts, setLoadingPrompts] = useState<Set<string>>(new Set());

  const getServerName = (serverId: string) => {
    return configs.find((c) => c.id === serverId)?.name || "Unknown Server";
  };

  const handleExecute = async (prompt: McpPrompt) => {
    const promptKey = `${prompt.serverId}:${prompt.name}`;
    setLoadingPrompts((prev) => new Set(prev).add(promptKey));
    setResults((prev) => ({ ...prev, [promptKey]: { success: false } }));

    try {
      const args = argValues[promptKey] || {};
      // Filter out empty values
      const cleanArgs: Record<string, string> = {};
      Object.entries(args).forEach(([key, value]) => {
        if (value && value.trim()) {
          cleanArgs[key] = value;
        }
      });

      const result = await getPrompt(
        prompt.serverId,
        prompt.name,
        Object.keys(cleanArgs).length > 0 ? cleanArgs : undefined
      );
      setResults((prev) => ({
        ...prev,
        [promptKey]: { success: true, data: result },
      }));
    } catch (error) {
      setResults((prev) => ({
        ...prev,
        [promptKey]: {
          success: false,
          error: error instanceof Error ? error.message : "프롬프트 실행 중 오류가 발생했습니다",
        },
      }));
    } finally {
      setLoadingPrompts((prev) => {
        const next = new Set(prev);
        next.delete(promptKey);
        return next;
      });
    }
  };

  const handleArgChange = (promptKey: string, argName: string, value: string) => {
    setArgValues((prev) => ({
      ...prev,
      [promptKey]: {
        ...prev[promptKey],
        [argName]: value,
      },
    }));
  };

  const renderPromptMessages = (data: unknown): ReactNode => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const promptData = data as any;
    const messages = promptData?.messages || [];

    if (messages.length === 0) {
      return (
        <pre className="text-xs bg-white dark:bg-zinc-900 p-3 rounded overflow-x-auto text-zinc-700 dark:text-zinc-300">
          {JSON.stringify(data, null, 2)}
        </pre>
      );
    }

    return (
      <div className="space-y-2">
        {messages.map((msg: { role?: string; content?: { type?: string; text?: string } }, idx: number) => (
          <div
            key={idx}
            className={cn(
              "p-3 rounded-lg",
              msg.role === "user"
                ? "bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800"
                : msg.role === "assistant"
                ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"
                : "bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
            )}
          >
            <div className="text-xs font-medium text-zinc-500 mb-1 uppercase">
              {msg.role || "unknown"}
            </div>
            <div className="text-sm whitespace-pre-wrap">
              {typeof msg.content === "string"
                ? msg.content
                : msg.content?.text || JSON.stringify(msg.content)}
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (prompts.length === 0) {
    return (
      <div className="text-center py-12 text-zinc-500 bg-white dark:bg-zinc-900 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700">
        <p>사용 가능한 Prompt가 없습니다.</p>
        <p className="text-sm">서버를 연결하면 Prompt가 표시됩니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {prompts.map((prompt) => {
        const promptKey = `${prompt.serverId}:${prompt.name}`;
        const isExpanded = expandedPrompt === promptKey;
        const isLoading = loadingPrompts.has(promptKey);
        const result = results[promptKey];
        const promptArgs = (prompt.arguments || []) as PromptArgument[];

        return (
          <div
            key={promptKey}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-sm overflow-hidden"
          >
            <button
              onClick={() => setExpandedPrompt(isExpanded ? null : promptKey)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-400" />
                )}
                <MessageSquare className="w-4 h-4 text-purple-500" />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{prompt.name}</h3>
                    <span className="text-xs px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-full text-zinc-500">
                      {getServerName(prompt.serverId)}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {prompt.description || "설명 없음"}
                  </p>
                </div>
              </div>
              <MessageSquare className="w-4 h-4 text-zinc-400" />
            </button>

            {isExpanded && (
              <div className="px-4 py-4 border-t border-zinc-100 dark:border-zinc-800 space-y-4">
                <div className="bg-zinc-50 dark:bg-zinc-800/50 p-4 rounded-lg">
                  <h4 className="text-sm font-medium mb-3">파라미터</h4>

                  {promptArgs.length > 0 ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleExecute(prompt);
                      }}
                      className="space-y-4"
                    >
                      {promptArgs.map((arg) => (
                        <div key={arg.name} className="space-y-1">
                          <label className="block text-sm font-medium">
                            {arg.name}
                            {arg.required && <span className="text-red-500 ml-1">*</span>}
                          </label>
                          {arg.description && (
                            <p className="text-xs text-zinc-500">{arg.description}</p>
                          )}
                          <input
                            type="text"
                            value={argValues[promptKey]?.[arg.name] || ""}
                            onChange={(e) => handleArgChange(promptKey, arg.name, e.target.value)}
                            required={arg.required}
                            className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 border-zinc-300 dark:border-zinc-700"
                          />
                        </div>
                      ))}
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                      >
                        {isLoading ? "실행 중..." : "Prompt 가져오기"}
                      </button>
                    </form>
                  ) : (
                    <div>
                      <p className="text-sm text-zinc-500 mb-4">
                        이 Prompt는 파라미터가 필요하지 않습니다.
                      </p>
                      <button
                        onClick={() => handleExecute(prompt)}
                        disabled={isLoading}
                        className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                      >
                        {isLoading ? "실행 중..." : "Prompt 가져오기"}
                      </button>
                    </div>
                  )}
                </div>

                {result && (
                  <div
                    className={cn(
                      "p-4 rounded-lg border",
                      result.success
                        ? "bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800"
                        : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                    )}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-purple-500" />
                      ) : result.success ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500" />
                      )}
                      <span className="text-sm font-medium">
                        {isLoading ? "실행 중..." : result.success ? "Prompt 메시지" : "실행 실패"}
                      </span>
                    </div>
                    {result.error && (
                      <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>
                    )}
                    {result.data ? renderPromptMessages(result.data) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
