"use client";

import { useState } from "react";
import { McpTool, McpServerConfig } from "@/lib/mcp/types";
import { useMcp } from "@/components/mcp-provider";
import { DynamicForm } from "./dynamic-form";
import { Play, ChevronDown, ChevronRight, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ToolExecutorProps {
  tools: McpTool[];
  configs: McpServerConfig[];
}

interface ExecutionResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

export function ToolExecutor({ tools, configs }: ToolExecutorProps) {
  const { executeTool } = useMcp();
  const [expandedTool, setExpandedTool] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, ExecutionResult>>({});
  const [loadingTools, setLoadingTools] = useState<Set<string>>(new Set());

  const getServerName = (serverId: string) => {
    return configs.find((c) => c.id === serverId)?.name || "Unknown Server";
  };

  const handleExecute = async (tool: McpTool, args: Record<string, unknown>) => {
    const toolKey = `${tool.serverId}:${tool.name}`;
    setLoadingTools((prev) => new Set(prev).add(toolKey));
    setResults((prev) => ({ ...prev, [toolKey]: { success: false } }));

    try {
      const result = await executeTool(tool.serverId, tool.name, args);
      setResults((prev) => ({
        ...prev,
        [toolKey]: { success: true, data: result },
      }));
    } catch (error) {
      setResults((prev) => ({
        ...prev,
        [toolKey]: {
          success: false,
          error: error instanceof Error ? error.message : "실행 중 오류가 발생했습니다",
        },
      }));
    } finally {
      setLoadingTools((prev) => {
        const next = new Set(prev);
        next.delete(toolKey);
        return next;
      });
    }
  };

  if (tools.length === 0) {
    return (
      <div className="text-center py-12 text-zinc-500 bg-white dark:bg-zinc-900 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700">
        <p>사용 가능한 Tool이 없습니다.</p>
        <p className="text-sm">서버를 연결하면 Tool이 표시됩니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tools.map((tool) => {
        const toolKey = `${tool.serverId}:${tool.name}`;
        const isExpanded = expandedTool === toolKey;
        const isLoading = loadingTools.has(toolKey);
        const result = results[toolKey];

        return (
          <div
            key={toolKey}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-sm overflow-hidden"
          >
            <button
              onClick={() => setExpandedTool(isExpanded ? null : toolKey)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-400" />
                )}
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{tool.name}</h3>
                    <span className="text-xs px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-full text-zinc-500">
                      {getServerName(tool.serverId)}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {tool.description || "설명 없음"}
                  </p>
                </div>
              </div>
              <Play className="w-4 h-4 text-zinc-400" />
            </button>

            {isExpanded && (
              <div className="px-4 py-4 border-t border-zinc-100 dark:border-zinc-800 space-y-4">
                <div className="bg-zinc-50 dark:bg-zinc-800/50 p-4 rounded-lg">
                  <h4 className="text-sm font-medium mb-3">파라미터</h4>
                  <DynamicForm
                    schema={tool.inputSchema || { type: "object", properties: {} }}
                    onSubmit={(args) => handleExecute(tool, args)}
                    submitLabel="Tool 실행"
                    isLoading={isLoading}
                  />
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
                        <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                      ) : result.success ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500" />
                      )}
                      <span className="text-sm font-medium">
                        {isLoading ? "실행 중..." : result.success ? "실행 성공" : "실행 실패"}
                      </span>
                    </div>
                    {result.error && (
                      <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>
                    )}
                    {result.data ? (
                      <pre className="text-xs bg-white dark:bg-zinc-900 p-3 rounded overflow-x-auto mt-2 text-zinc-700 dark:text-zinc-300">
                        {JSON.stringify(result.data, null, 2)}
                      </pre>
                    ) : null}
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
