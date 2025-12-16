"use client";

import { useEffect, useState } from "react";
import { McpServerConfig } from "@/lib/mcp/types";
import { Check, Settings2, X, Wrench } from "lucide-react";

interface McpToolToggleProps {
  selectedServerIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

export function McpToolToggle({ selectedServerIds, onSelectionChange }: McpToolToggleProps) {
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/mcp/connectedServers")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setServers(data);
          // If this is the first load and we have no selection, select all by default
          if (!hasLoaded && selectedServerIds.length === 0 && data.length > 0) {
             onSelectionChange(data.map(s => s.id));
          }
          setHasLoaded(true);
        }
      })
      .catch(console.error);
  }, [hasLoaded]); // Run once mostly, but depend on hasLoaded to avoid loop if parent updates

  const toggleServer = (id: string) => {
    if (selectedServerIds.includes(id)) {
      onSelectionChange(selectedServerIds.filter((s) => s !== id));
    } else {
      onSelectionChange([...selectedServerIds, id]);
    }
  };

  if (servers.length === 0) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`p-2 rounded-md transition-colors flex items-center gap-2 text-sm font-medium
          ${selectedServerIds.length > 0 
            ? "text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400" 
            : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
        title="MCP Tools"
      >
        <Wrench className="w-5 h-5" />
        <span className="hidden md:inline">Tools ({selectedServerIds.length})</span>
      </button>

      {isOpen && (
        <>
          <div 
            className="fixed inset-0 z-40" 
            onClick={() => setIsOpen(false)} 
          />
          <div className="absolute bottom-full mb-2 left-0 w-64 bg-white dark:bg-zinc-900 rounded-lg shadow-xl border border-zinc-200 dark:border-zinc-800 z-50 p-3">
             <div className="flex items-center justify-between mb-2 pb-2 border-b border-zinc-100 dark:border-zinc-800">
               <span className="font-semibold text-sm">Active MCP Servers</span>
               <button onClick={() => setIsOpen(false)}><X className="w-4 h-4 text-zinc-400" /></button>
             </div>
             <div className="space-y-1 max-h-60 overflow-y-auto">
               {servers.map((server) => (
                 <button
                   key={server.id}
                   type="button"
                   onClick={() => toggleServer(server.id)}
                   className="w-full text-left px-2 py-1.5 rounded-md text-sm flex items-center justify-between hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                 >
                   <span className="truncate">{server.name}</span>
                   {selectedServerIds.includes(server.id) && (
                     <Check className="w-4 h-4 text-blue-600" />
                   )}
                 </button>
               ))}
               {servers.length === 0 && <div className="text-zinc-500 text-xs px-2">No connected servers</div>}
             </div>
          </div>
        </>
      )}
    </div>
  );
}
