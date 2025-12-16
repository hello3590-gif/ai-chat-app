import { NextRequest, NextResponse } from "next/server";
import { mcpManager } from "@/lib/mcp/McpManager";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> }
) {
  const { action } = await params;

  try {
    const body = await req.json();

    switch (action) {
      case "connect":
        await mcpManager.connectServer(body);
        return NextResponse.json({ success: true });

      case "disconnect":
        await mcpManager.disconnectServer(body.id);
        return NextResponse.json({ success: true });

      case "execute":
        const toolResult = await mcpManager.callTool(body.serverId, body.toolName, body.args);
        return NextResponse.json({ result: toolResult });

      case "readResource":
        const resourceResult = await mcpManager.readResource(body.serverId, body.uri);
        return NextResponse.json({ result: resourceResult });

      case "getPrompt":
        const promptResult = await mcpManager.getPrompt(body.serverId, body.name, body.args);
        return NextResponse.json({ result: promptResult });

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error: unknown) {
    console.error(`MCP Action ${action} failed:`, error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return NextResponse.json({ error: (error as any).message }, { status: 500 });
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> }
) {
  const { action } = await params;

  try {
    switch (action) {
      case "status":
        const statuses = mcpManager.getStatuses();
        return NextResponse.json(statuses);

      case "tools":
        const tools = await mcpManager.listTools();
        return NextResponse.json(tools);
      
      case "resources":
        const resources = await mcpManager.listResources();
        return NextResponse.json(resources);

      case "prompts":
        const prompts = await mcpManager.listPrompts();
        return NextResponse.json(prompts);

      case "connectedServers":
        const connectedConfigs = mcpManager.getConnectedConfigs();
        return NextResponse.json(connectedConfigs);

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error: unknown) {
    console.error(`MCP Action ${action} failed:`, error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return NextResponse.json({ error: (error as any).message }, { status: 500 });
  }
}
