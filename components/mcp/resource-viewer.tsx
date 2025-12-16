"use client";

import { useState } from "react";
import { McpResource, McpServerConfig } from "@/lib/mcp/types";
import { useMcp } from "@/components/mcp-provider";
import { FileText, ChevronDown, ChevronRight, Loader2, Eye, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResourceViewerProps {
  resources: McpResource[];
  configs: McpServerConfig[];
}

interface ResourceContent {
  loading: boolean;
  data?: unknown;
  error?: string;
}

export function ResourceViewer({ resources, configs }: ResourceViewerProps) {
  const { readResource } = useMcp();
  const [expandedResource, setExpandedResource] = useState<string | null>(null);
  const [contents, setContents] = useState<Record<string, ResourceContent>>({});

  const getServerName = (serverId: string) => {
    return configs.find((c) => c.id === serverId)?.name || "Unknown Server";
  };

  const handleReadResource = async (resource: McpResource) => {
    const resourceKey = `${resource.serverId}:${resource.uri}`;
    
    // Toggle expand/collapse
    if (expandedResource === resourceKey) {
      setExpandedResource(null);
      return;
    }
    
    setExpandedResource(resourceKey);
    
    // If already loaded, don't reload
    if (contents[resourceKey]?.data) {
      return;
    }

    setContents((prev) => ({
      ...prev,
      [resourceKey]: { loading: true },
    }));

    try {
      const result = await readResource(resource.serverId, resource.uri);
      setContents((prev) => ({
        ...prev,
        [resourceKey]: { loading: false, data: result },
      }));
    } catch (error) {
      setContents((prev) => ({
        ...prev,
        [resourceKey]: {
          loading: false,
          error: error instanceof Error ? error.message : "리소스를 읽는 중 오류가 발생했습니다",
        },
      }));
    }
  };

  const renderContent = (content: ResourceContent, mimeType?: string) => {
    if (content.loading) {
      return (
        <div className="flex items-center gap-2 text-zinc-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>로딩 중...</span>
        </div>
      );
    }

    if (content.error) {
      return (
        <div className="flex items-center gap-2 text-red-500">
          <AlertCircle className="w-4 h-4" />
          <span>{content.error}</span>
        </div>
      );
    }

    if (!content.data) {
      return null;
    }

    // Handle different content types
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const resourceData = content.data as any;
    const contentItems = resourceData.contents || [];

    return (
      <div className="space-y-3">
        {contentItems.map((item: { uri?: string; mimeType?: string; text?: string; blob?: string }, idx: number) => (
          <div key={idx} className="bg-zinc-50 dark:bg-zinc-800/50 rounded-lg overflow-hidden">
            {item.mimeType && (
              <div className="px-3 py-1 bg-zinc-100 dark:bg-zinc-700 text-xs text-zinc-500 dark:text-zinc-400">
                {item.mimeType}
              </div>
            )}
            {item.text && (
              <pre className="p-3 text-sm overflow-x-auto whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                {item.text}
              </pre>
            )}
            {item.blob && (
              <div className="p-3 text-sm text-zinc-500">
                [Binary data: {item.blob.length} characters base64]
              </div>
            )}
          </div>
        ))}
        {contentItems.length === 0 && (
          <pre className="p-3 text-sm bg-zinc-50 dark:bg-zinc-800/50 rounded-lg overflow-x-auto text-zinc-700 dark:text-zinc-300">
            {JSON.stringify(content.data, null, 2)}
          </pre>
        )}
      </div>
    );
  };

  if (resources.length === 0) {
    return (
      <div className="text-center py-12 text-zinc-500 bg-white dark:bg-zinc-900 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700">
        <p>사용 가능한 Resource가 없습니다.</p>
        <p className="text-sm">서버를 연결하면 Resource가 표시됩니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {resources.map((resource) => {
        const resourceKey = `${resource.serverId}:${resource.uri}`;
        const isExpanded = expandedResource === resourceKey;
        const content = contents[resourceKey];

        return (
          <div
            key={resourceKey}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-sm overflow-hidden"
          >
            <button
              onClick={() => handleReadResource(resource)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-zinc-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-zinc-400" />
                )}
                <FileText className="w-4 h-4 text-blue-500" />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{resource.name}</h3>
                    <span className="text-xs px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-full text-zinc-500">
                      {getServerName(resource.serverId)}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono">
                    {resource.uri}
                  </p>
                  {resource.mimeType && (
                    <p className="text-xs text-zinc-400 mt-0.5">{resource.mimeType}</p>
                  )}
                </div>
              </div>
              <Eye className="w-4 h-4 text-zinc-400" />
            </button>

            {isExpanded && (
              <div className={cn(
                "px-4 py-4 border-t border-zinc-100 dark:border-zinc-800",
                content?.loading && "animate-pulse"
              )}>
                <h4 className="text-sm font-medium mb-3">콘텐츠</h4>
                {content ? (
                  renderContent(content, resource.mimeType)
                ) : (
                  <div className="flex items-center gap-2 text-zinc-500">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>로딩 중...</span>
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
