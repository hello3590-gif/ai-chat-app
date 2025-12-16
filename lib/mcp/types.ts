export type McpServerType = 'stdio' | 'sse' | 'streamable-http';

export interface McpServerConfig {
  id: string;
  name: string;
  transportType: McpServerType;
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  enabled: boolean;
}

export interface McpTool {
  name: string;
  description?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputSchema: any;
  serverId: string;
}

export interface McpResource {
  uri: string;
  name: string;
  mimeType?: string;
  serverId: string;
}

export interface McpPrompt {
  name: string;
  description?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  arguments?: any[];
  serverId: string;
}

export interface ServerStatus {
  id: string;
  status: 'connected' | 'disconnected' | 'connecting' | 'error';
  error?: string;
}
