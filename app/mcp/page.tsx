"use client";

import { useState } from "react";
import { useMcp } from "@/components/mcp-provider";
import { ServerConfigForm } from "@/components/mcp/server-config-form";
import { ToolExecutor } from "@/components/mcp/tool-executor";
import { ResourceViewer } from "@/components/mcp/resource-viewer";
import { PromptExecutor } from "@/components/mcp/prompt-executor";
import { ArrowLeft, Plus, Power, Trash2, Edit, Terminal, Loader2, Download, Upload, AlertCircle, Globe } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function McpPage() {
  const { configs, statuses, tools, resources, prompts, isInitialized, addConfig, removeConfig, updateConfig, connectServer, disconnectServer, addConfig: importConfig } = useMcp();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"servers" | "tools" | "prompts" | "resources">("servers");

  const getStatus = (id: string) => statuses.find(s => s.id === id);

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(configs, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "mcp_servers.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = JSON.parse(e.target?.result as string);
          if (Array.isArray(imported)) {
            // Avoid duplicates by ID check? Or just add all?
            // Simple approach: Add non-existing IDs
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            imported.forEach((cfg: any) => {
                 if (!configs.find(c => c.id === cfg.id)) {
                     // Check minimal required fields
                     if (cfg.name && (cfg.transportType === 'stdio' || cfg.transportType === 'sse' || cfg.transportType === 'streamable-http')) {
                         importConfig(cfg);
                     }
                 }
            });
            alert("Configuration imported successfully!");
          }
        } catch (error) {
          console.error("Import failed:", error);
          alert("Failed to import configuration. Invalid JSON.");
        }
      };
      reader.readAsText(file);
    }
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-zinc-500">Initializing MCP Manager...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 font-sans">
      <header className="flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <Link href="/" className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-xl font-bold tracking-tight">MCP Server Management</h1>
        </div>
        <div className="flex items-center gap-2">
            <button
                onClick={handleExport}
                className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition-colors"
                title="Export Configuration"
            >
                <Download className="w-5 h-5" />
            </button>
            <label className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition-colors cursor-pointer" title="Import Configuration">
                <Upload className="w-5 h-5" />
                <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="flex gap-2 border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <button
            onClick={() => setActiveTab("servers")}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === "servers"
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
            )}
          >
            Servers ({configs.length})
          </button>
          <button
            onClick={() => setActiveTab("tools")}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === "tools"
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
            )}
          >
            Tools ({tools.length})
          </button>
          <button
            onClick={() => setActiveTab("prompts")}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === "prompts"
                ? "border-purple-600 text-purple-600 dark:text-purple-400"
                : "border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
            )}
          >
            Prompts ({prompts.length})
          </button>
          <button
            onClick={() => setActiveTab("resources")}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap",
              activeTab === "resources"
                ? "border-green-600 text-green-600 dark:text-green-400"
                : "border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
            )}
          >
            Resources ({resources.length})
          </button>
        </div>

        {activeTab === "servers" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Configured Servers</h2>
              <button
                onClick={() => setShowAddForm(true)}
                className="px-3 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Server
              </button>
            </div>

            {showAddForm && (
              <ServerConfigForm
                onSave={(config) => {
                  addConfig(config);
                  setShowAddForm(false);
                }}
                onCancel={() => setShowAddForm(false)}
              />
            )}

            <div className="grid gap-4">
              {configs.map((config) => {
                const status = getStatus(config.id);
                const isConnected = status?.status === "connected";
                const isConnecting = status?.status === "connecting";
                const isError = status?.status === "error";

                if (editingId === config.id) {
                  return (
                    <ServerConfigForm
                      key={config.id}
                      initialConfig={config}
                      onSave={(newConfig) => {
                        updateConfig(newConfig);
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  );
                }

                return (
                  <div key={config.id} className="p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-lg">{config.name}</h3>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-xs font-medium border",
                          isConnected ? "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800" :
                          isConnecting ? "bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800" :
                          isError ? "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800" :
                          "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700"
                        )}>
                          {status?.status || "disconnected"}
                        </span>
                      </div>
                      <div className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-4">
                        <span className="flex items-center gap-1">
                          {config.transportType === "stdio" ? (
                            <Terminal className="w-3 h-3" />
                          ) : config.transportType === "streamable-http" ? (
                            <Globe className="w-3 h-3" />
                          ) : (
                            <Power className="w-3 h-3" />
                          )}
                          <span className="text-xs px-1.5 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded">
                            {config.transportType}
                          </span>
                          {config.transportType === "stdio" ? config.command : config.url}
                        </span>
                      </div>
                      {isError && (
                        <p className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          {status?.error}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => isConnected ? disconnectServer(config.id) : connectServer(config.id)}
                        disabled={isConnecting}
                        className={cn(
                          "px-3 py-1.5 rounded-md text-sm font-medium border flex items-center gap-2 transition-colors",
                          isConnected 
                            ? "border-red-200 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20"
                            : "border-green-200 text-green-600 hover:bg-green-50 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-900/20"
                        )}
                      >
                        {isConnecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Power className="w-4 h-4" />}
                        {isConnected ? "Disconnect" : "Connect"}
                      </button>
                      <button
                        onClick={() => setEditingId(config.id)}
                        className="p-2 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm("Are you sure you want to delete this server?")) {
                            removeConfig(config.id);
                          }
                        }}
                        className="p-2 text-zinc-500 hover:text-red-600 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              
              {configs.length === 0 && !showAddForm && (
                <div className="text-center py-12 text-zinc-500 bg-white dark:bg-zinc-900 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700">
                  <p>No servers configured.</p>
                  <p className="text-sm">Click &quot;Add Server&quot; to get started.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "tools" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Available Tools ({tools.length})</h2>
            <ToolExecutor tools={tools} configs={configs} />
          </div>
        )}

        {activeTab === "prompts" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Available Prompts ({prompts.length})</h2>
            <PromptExecutor prompts={prompts} configs={configs} />
          </div>
        )}

        {activeTab === "resources" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Available Resources ({resources.length})</h2>
            <ResourceViewer resources={resources} configs={configs} />
          </div>
        )}
      </main>
    </div>
  );
}
