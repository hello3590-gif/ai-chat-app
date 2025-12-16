"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useRef } from "react";
import { McpServerConfig, ServerStatus, McpTool, McpResource, McpPrompt } from "@/lib/mcp/types";

interface McpContextType {
  configs: McpServerConfig[];
  statuses: ServerStatus[];
  tools: McpTool[];
  resources: McpResource[];
  prompts: McpPrompt[];
  isInitialized: boolean;
  addConfig: (config: McpServerConfig) => void;
  removeConfig: (id: string) => void;
  updateConfig: (config: McpServerConfig) => void;
  connectServer: (id: string) => Promise<void>;
  disconnectServer: (id: string) => Promise<void>;
  refreshStatus: () => Promise<void>;
  refreshTools: () => Promise<void>;
  refreshResources: () => Promise<void>;
  refreshPrompts: () => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  executeTool: (serverId: string, toolName: string, args: any) => Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readResource: (serverId: string, uri: string) => Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getPrompt: (serverId: string, name: string, args?: Record<string, string>) => Promise<any>;
}

const McpContext = createContext<McpContextType | undefined>(undefined);

export function McpProvider({ children }: { children: ReactNode }) {
  const [configs, setConfigs] = useState<McpServerConfig[]>([]);
  const [statuses, setStatuses] = useState<ServerStatus[]>([]);
  const [tools, setTools] = useState<McpTool[]>([]);
  const [resources, setResources] = useState<McpResource[]>([]);
  const [prompts, setPrompts] = useState<McpPrompt[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const initRef = useRef(false);

  const refreshStatus = async () => {
    try {
      const res = await fetch("/api/mcp/status");
      if (res.ok) {
        const data = await res.json();
        setStatuses(data);
      }
    } catch (e) {
      console.error("Failed to fetch status", e);
    }
  };

  const refreshTools = async () => {
    try {
      const res = await fetch("/api/mcp/tools");
      if (res.ok) {
        const data = await res.json();
        setTools(data);
      }
    } catch (e) {
      console.error("Failed to fetch tools", e);
    }
  };

  const refreshResources = async () => {
    try {
      const res = await fetch("/api/mcp/resources");
      if (res.ok) {
        const data = await res.json();
        setResources(data);
      }
    } catch (e) {
      console.error("Failed to fetch resources", e);
    }
  };

  const refreshPrompts = async () => {
    try {
      const res = await fetch("/api/mcp/prompts");
      if (res.ok) {
        const data = await res.json();
        setPrompts(data);
      }
    } catch (e) {
      console.error("Failed to fetch prompts", e);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const executeTool = async (serverId: string, toolName: string, args: any) => {
    const res = await fetch("/api/mcp/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, toolName, args }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to execute tool");
    return data.result;
  };

  const readResource = async (serverId: string, uri: string) => {
    const res = await fetch("/api/mcp/readResource", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, uri }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to read resource");
    return data.result;
  };

  const getPrompt = async (serverId: string, name: string, args?: Record<string, string>) => {
    const res = await fetch("/api/mcp/getPrompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serverId, name, args }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to get prompt");
    return data.result;
  };

  const connectServerApi = async (config: McpServerConfig) => {
    try {
        const res = await fetch("/api/mcp/connect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(config),
        });
        
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Failed to connect to server");
        }
        
        refreshStatus();
        refreshTools();
        refreshResources();
        refreshPrompts();
    } catch (e) {
        console.error("Connection failed:", e);
        // 사용자에게 에러 알림 (선택적)
        // alert(`Failed to connect to ${config.name}: ${(e as Error).message}`);
        // 에러 상태는 refreshStatus를 통해 UI에 반영됨
        refreshStatus();
    }
  };

  /** 서버에서 이미 연결된 서버 목록 가져오기 */
  const fetchConnectedServers = async (): Promise<McpServerConfig[]> => {
    try {
      const res = await fetch("/api/mcp/connectedServers");
      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      console.error("Failed to fetch connected servers", e);
    }
    return [];
  };

  /** 초기화: localStorage와 서버 상태를 동기화 */
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    const initialize = async () => {
      // 1. 서버에서 이미 연결된 서버 목록 가져오기
      const connectedServers = await fetchConnectedServers();
      const connectedIds = new Set(connectedServers.map(s => s.id));

      // 2. localStorage에서 저장된 설정 가져오기
      const saved = localStorage.getItem("mcp_servers");
      let localConfigs: McpServerConfig[] = [];
      
      if (saved) {
        try {
          localConfigs = JSON.parse(saved);
        } catch (e) {
          console.error("Failed to parse mcp_servers", e);
        }
      }

      // 3. 병합: 서버에서 연결된 서버 + localStorage 설정
      const mergedConfigs = new Map<string, McpServerConfig>();
      
      // localStorage 설정을 먼저 추가
      localConfigs.forEach(cfg => {
        mergedConfigs.set(cfg.id, cfg);
      });

      // 서버에서 연결된 서버 설정으로 업데이트 (enabled: true로 표시)
      connectedServers.forEach(cfg => {
        const existing = mergedConfigs.get(cfg.id);
        if (existing) {
          // 기존 설정 유지하되 enabled 상태만 true로
          mergedConfigs.set(cfg.id, { ...existing, enabled: true });
        } else {
          // 서버에만 있는 설정 추가
          mergedConfigs.set(cfg.id, { ...cfg, enabled: true });
        }
      });

      const finalConfigs = Array.from(mergedConfigs.values());
      setConfigs(finalConfigs);

      // 4. 아직 연결되지 않은 enabled 서버만 연결
      for (const cfg of finalConfigs) {
        if (cfg.enabled && !connectedIds.has(cfg.id)) {
          try {
            await connectServerApi(cfg);
          } catch (e) {
            console.error(`Failed to connect server ${cfg.name}:`, e);
          }
        }
      }

      // 5. 데이터 새로고침
      await Promise.all([
        refreshStatus(),
        refreshTools(),
        refreshResources(),
        refreshPrompts(),
      ]);

      setIsInitialized(true);
    };

    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // localStorage 저장 (초기화 완료 후에만)
  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem("mcp_servers", JSON.stringify(configs));
    }
  }, [configs, isInitialized]);

  // Poll status and data
  useEffect(() => {
    const interval = setInterval(() => {
      refreshStatus();
      refreshTools();
      refreshResources();
      refreshPrompts();
    }, 5000);
    
    refreshStatus();
    refreshTools();
    refreshResources();
    refreshPrompts();

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addConfig = (config: McpServerConfig) => {
    setConfigs((prev) => [...prev, config]);
    if (config.enabled) {
        connectServerApi(config);
    }
  };

  const removeConfig = async (id: string) => {
    setConfigs((prev) => prev.filter((c) => c.id !== id));
    await fetch("/api/mcp/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
    });
    refreshStatus();
    refreshTools();
    refreshResources();
    refreshPrompts();
  };

  const updateConfig = (config: McpServerConfig) => {
    setConfigs((prev) => prev.map((c) => (c.id === config.id ? config : c)));
    if (config.enabled) {
        connectServerApi(config);
    } else {
        disconnectServer(config.id);
    }
  };

  const connectServer = async (id: string) => {
    const config = configs.find(c => c.id === id);
    if (config) {
        const newConfig = { ...config, enabled: true };
        updateConfig(newConfig);
    }
  };

  const disconnectServer = async (id: string) => {
    const config = configs.find(c => c.id === id);
    if (config) {
        // Update local state first to disable
        setConfigs((prev) => prev.map((c) => (c.id === id ? { ...c, enabled: false } : c)));
        
        await fetch("/api/mcp/disconnect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
        });
        refreshStatus();
    }
  };

  return (
    <McpContext.Provider
      value={{
        configs,
        statuses,
        tools,
        resources,
        prompts,
        isInitialized,
        addConfig,
        removeConfig,
        updateConfig,
        connectServer,
        disconnectServer,
        refreshStatus,
        refreshTools,
        refreshResources,
        refreshPrompts,
        executeTool,
        readResource,
        getPrompt,
      }}
    >
      {children}
    </McpContext.Provider>
  );
}

export function useMcp() {
  const context = useContext(McpContext);
  if (context === undefined) {
    throw new Error("useMcp must be used within a McpProvider");
  }
  return context;
}
