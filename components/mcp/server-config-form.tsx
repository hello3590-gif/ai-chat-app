"use client";

import { useState } from "react";
import { McpServerConfig, McpServerType } from "@/lib/mcp/types";
import { Save } from "lucide-react";

interface ServerConfigFormProps {
  initialConfig?: McpServerConfig;
  onSave: (config: McpServerConfig) => void;
  onCancel: () => void;
}

export function ServerConfigForm({ initialConfig, onSave, onCancel }: ServerConfigFormProps) {
  const [name, setName] = useState(initialConfig?.name || "");
  const [transportType, setTransportType] = useState<McpServerType>(initialConfig?.transportType || "stdio");
  const [command, setCommand] = useState(initialConfig?.command || "");
  const [args, setArgs] = useState(initialConfig?.args?.join(" ") || "");
  const [url, setUrl] = useState(initialConfig?.url || "");
  const [env, setEnv] = useState<string>(
    initialConfig?.env ? Object.entries(initialConfig.env).map(([k, v]) => `${k}=${v}`).join("\n") : ""
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const envObj: Record<string, string> = {};
    env.split("\n").forEach(line => {
      const [key, ...vals] = line.split("=");
      if (key && vals.length > 0) {
        envObj[key.trim()] = vals.join("=").trim();
      }
    });

    const config: McpServerConfig = {
      id: initialConfig?.id || crypto.randomUUID(),
      name,
      transportType,
      command: transportType === "stdio" ? command : undefined,
      args: transportType === "stdio" ? args.split(" ").filter(Boolean) : undefined,
      url: (transportType === "sse" || transportType === "streamable-http") ? url : undefined,
      env: Object.keys(envObj).length > 0 ? envObj : undefined,
      enabled: initialConfig?.enabled ?? true,
    };

    onSave(config);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-4 border rounded-lg bg-zinc-50 dark:bg-zinc-800/50">
      <div>
        <label className="block text-sm font-medium mb-1">Server Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Transport Type</label>
        <select
          value={transportType}
          onChange={(e) => setTransportType(e.target.value as McpServerType)}
          className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900"
        >
          <option value="stdio">Stdio (로컬 프로세스)</option>
          <option value="streamable-http">Streamable HTTP (권장)</option>
          <option value="sse">SSE (레거시)</option>
        </select>
        <p className="text-xs text-zinc-500 mt-1">
          {transportType === "stdio" && "로컬에서 MCP 서버 프로세스를 직접 실행합니다."}
          {transportType === "streamable-http" && "HTTP를 통한 양방향 스트리밍 통신을 지원합니다."}
          {transportType === "sse" && "Server-Sent Events를 통한 단방향 스트리밍입니다."}
        </p>
      </div>

      {transportType === "stdio" ? (
        <>
          <div>
            <label className="block text-sm font-medium mb-1">Command</label>
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="npx, python, etc."
              className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Arguments (space separated)</label>
            <input
              type="text"
              value={args}
              onChange={(e) => setArgs(e.target.value)}
              placeholder="-y @modelcontextprotocol/server-memory"
              className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Environment Variables (KEY=VALUE per line)</label>
            <textarea
              value={env}
              onChange={(e) => setEnv(e.target.value)}
              className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900 font-mono text-sm"
              rows={3}
            />
          </div>
        </>
      ) : (
        <div>
          <label className="block text-sm font-medium mb-1">Server URL</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={transportType === "streamable-http" ? "http://localhost:3000/mcp" : "http://localhost:3000/sse"}
            className="w-full px-3 py-2 rounded-md border bg-white dark:bg-zinc-900"
            required
          />
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm rounded-md border hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          Save Server
        </button>
      </div>
    </form>
  );
}
