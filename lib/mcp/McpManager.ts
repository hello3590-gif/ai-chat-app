import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpServerConfig, McpTool, McpResource, McpPrompt, ServerStatus } from "./types";

type McpTransport = StdioClientTransport | SSEClientTransport | StreamableHTTPClientTransport;

interface ConnectedClient {
  client: Client;
  transport: McpTransport;
  config: McpServerConfig;
}

export class McpManager {
  private clients: Map<string, ConnectedClient> = new Map();
  private connectionStatuses: Map<string, ServerStatus> = new Map();

  constructor() {}

  async connectServer(config: McpServerConfig): Promise<void> {
    if (this.clients.has(config.id)) {
      await this.disconnectServer(config.id);
    }

    this.updateStatus(config.id, 'connecting');

    try {
      let transport: McpTransport;

      if (config.transportType === 'stdio') {
        if (!config.command) throw new Error("Command is required for stdio transport");
        
        const isWindows = process.platform === 'win32';
        let command = config.command;
        
        // Windows 환경에서 npx, npm, pnpm 등의 명령어에 .cmd 확장자 자동 추가
        if (isWindows && ['npx', 'npm', 'pnpm', 'yarn'].includes(command) && !command.endsWith('.cmd')) {
          command = `${command}.cmd`;
        }

        // Filter out undefined values from process.env
        const processEnv: Record<string, string> = {};
        Object.entries(process.env).forEach(([key, value]) => {
          if (value !== undefined) {
            processEnv[key] = value;
          }
        });
        
        transport = new StdioClientTransport({
          command: command,
          args: config.args || [],
          env: { ...processEnv, ...(config.env || {}) },
        });
      } else if (config.transportType === 'sse') {
        if (!config.url) throw new Error("URL is required for SSE transport");
        transport = new SSEClientTransport(new URL(config.url));
      } else if (config.transportType === 'streamable-http') {
        if (!config.url) throw new Error("URL is required for Streamable HTTP transport");
        transport = new StreamableHTTPClientTransport(new URL(config.url));
      } else {
        throw new Error("Invalid transport type");
      }

      const client = new Client(
        {
          name: "mcp-client-nextjs",
          version: "0.1.0",
        },
        {
          capabilities: {
            prompts: {},
            resources: {},
            tools: {},
          } as any,
        }
      );

      await client.connect(transport);

      this.clients.set(config.id, { client, transport, config });
      this.updateStatus(config.id, 'connected');
      console.log(`Connected to MCP server: ${config.name}`);
    } catch (error: unknown) {
      console.error(`Failed to connect to MCP server ${config.name} (ID: ${config.id})`);
      console.error(`Transport type: ${config.transportType}`);
      if (config.transportType === 'stdio') {
          console.error(`Command: ${config.command}, Args: ${config.args?.join(' ')}`);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      console.error(`Error details:`, (error as any).message || error);
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.updateStatus(config.id, 'error', (error as any).message);
      throw error;
    }
  }

  async disconnectServer(id: string): Promise<void> {
    const connection = this.clients.get(id);
    if (connection) {
      try {
        await connection.transport.close();
      } catch (e) {
        console.error("Error closing transport:", e);
      }
      this.clients.delete(id);
    }
    this.updateStatus(id, 'disconnected');
  }

  async listTools(): Promise<McpTool[]> {
    const allTools: McpTool[] = [];
    for (const [serverId, connection] of this.clients.entries()) {
      try {
        const result = await connection.client.listTools();
        const tools = result.tools.map(tool => ({
          ...tool,
          serverId,
        }));
        allTools.push(...tools);
      } catch (error: any) {
        // Method not found (-32601) is unexpected for tools, but log it quietly
        if (error?.code !== -32601) {
          console.error(`Error listing tools for server ${serverId}:`, error);
        }
      }
    }
    return allTools;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async callTool(serverId: string, toolName: string, args: any): Promise<any> {
    const connection = this.clients.get(serverId);
    if (!connection) throw new Error(`Server ${serverId} not connected`);
    
    return await connection.client.callTool({
      name: toolName,
      arguments: args,
    });
  }

  async listResources(): Promise<McpResource[]> {
    const allResources: McpResource[] = [];
    for (const [serverId, connection] of this.clients.entries()) {
      try {
        const result = await connection.client.listResources();
        const resources = result.resources.map(resource => ({
          ...resource,
          serverId,
        }));
        allResources.push(...resources);
      } catch (error: any) {
        // Method not found (-32601) is expected if server doesn't support resources
        if (error?.code !== -32601) {
          console.error(`Error listing resources for server ${serverId}:`, error);
        }
      }
    }
    return allResources;
  }
    
  async listPrompts(): Promise<McpPrompt[]> {
      const allPrompts: McpPrompt[] = [];
      for (const [serverId, connection] of this.clients.entries()) {
        try {
          const result = await connection.client.listPrompts();
          const prompts = result.prompts.map(prompt => ({
            ...prompt,
            serverId,
          }));
          allPrompts.push(...prompts);
        } catch (error: any) {
          // Method not found (-32601) is expected if server doesn't support prompts
          if (error?.code !== -32601) {
            console.error(`Error listing prompts for server ${serverId}:`, error);
          }
        }
      }
      return allPrompts;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async readResource(serverId: string, uri: string): Promise<any> {
    const connection = this.clients.get(serverId);
    if (!connection) throw new Error(`Server ${serverId} not connected`);
    
    return await connection.client.readResource({ uri });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async getPrompt(serverId: string, name: string, args?: Record<string, string>): Promise<any> {
    const connection = this.clients.get(serverId);
    if (!connection) throw new Error(`Server ${serverId} not connected`);
    
    return await connection.client.getPrompt({ name, arguments: args });
  }

  getStatuses(): ServerStatus[] {
    return Array.from(this.connectionStatuses.values());
  }

  /** 현재 연결된 모든 Client와 ID 반환 */
  getAllClients(): { id: string; client: Client; config: McpServerConfig }[] {
    return Array.from(this.clients.entries()).map(([id, data]) => ({
      id,
      client: data.client,
      config: data.config
    }));
  }

  /** 현재 연결된 모든 Client 인스턴스 반환 */
  getClients(): Client[] {
    return Array.from(this.clients.values()).map(c => c.client);
  }

  /** 특정 ID의 Client 인스턴스 반환 */
  getClient(id: string): Client | undefined {
    return this.clients.get(id)?.client;
  }

  /** 현재 연결된 서버들의 config 목록 반환 */
  getConnectedConfigs(): McpServerConfig[] {
    return Array.from(this.clients.values()).map(c => c.config);
  }

  /** 특정 서버가 연결되어 있는지 확인 */
  isConnected(id: string): boolean {
    return this.clients.has(id);
  }

  private updateStatus(id: string, status: ServerStatus['status'], error?: string) {
    this.connectionStatuses.set(id, { id, status, error });
  }
}

// Global instance for Next.js development
const globalForMcp = globalThis as unknown as { mcpManager: McpManager };

export const mcpManager = globalForMcp.mcpManager || new McpManager();

if (process.env.NODE_ENV !== 'production') {
  globalForMcp.mcpManager = mcpManager;
}
