import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, mcpToTool } from "@google/genai";
import { mcpManager } from "@/lib/mcp/McpManager";

const apiKey = process.env.GEMINI_API_KEY;

export async function POST(req: NextRequest) {
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not set in environment variables." },
      { status: 500 }
    );
  }

  try {
    const { messages, activeServerIds } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "Invalid request body. 'messages' array is required." },
        { status: 400 }
      );
    }

    // Get active clients
    const allClients = mcpManager.getAllClients();
    const activeClients = activeServerIds 
        ? allClients.filter(c => activeServerIds.includes(c.id))
        : allClients;

    // Convert MCP clients to Gemini Tools and build a lookup map
    const tools: any[] = [];
    const toolServerMap = new Map<string, string>();
    
    for (const clientWrapper of activeClients) {
        try {
            const clientTools = await clientWrapper.client.listTools();
            try {
                const toolObject = mcpToTool(clientWrapper.client);
                tools.push(toolObject);
            } catch (toolError: any) {
                console.error(`Failed to convert client ${clientWrapper.id} to tool:`, toolError);
                // Continue with other clients even if conversion fails
            }
            
            for (const tool of clientTools.tools) {
                toolServerMap.set(tool.name, clientWrapper.id);
            }
        } catch (e) {
            console.error(`Failed to list tools for client ${clientWrapper.id}:`, e);
            // Continue with other clients even if one fails
        }
    }

    const genAI = new GoogleGenAI({ apiKey });
    const modelName = process.env.LLM_MODEL || "gemini-2.0-flash";
    
    // Convert messages to Content format for history
    const history = messages.slice(0, -1).map((msg: any) => ({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.text }],
    }));

    // Create chat with tools and config
    const chat = genAI.chats.create({
      model: modelName,
      config: {
        tools: tools.length > 0 ? tools : undefined,
        automaticFunctionCalling: { disable: true }
      },
      history: history.length > 0 ? history : undefined,
    });

    const lastMessage = messages[messages.length - 1];

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        
        async function processTurn(input: string | any) {
            try {
                // Handle both string messages and function responses
                let messageParam: any;
                if (typeof input === 'string') {
                    messageParam = input;
                } else {
                    // Function response format
                    messageParam = {
                        functionResponse: {
                            name: input.name,
                            response: input.response
                        }
                    };
                }
                
                const result = await chat.sendMessageStream({ message: messageParam });
                
                for await (const chunk of result) {
                    try {
                        const text = chunk.text;
                        if (text) {
                            controller.enqueue(encoder.encode(text));
                        }

                        // Check for function calls in the chunk
                        const functionCalls = chunk.functionCalls;
                        
                        if (functionCalls && functionCalls.length > 0) {
                            for (const call of functionCalls) {
                                // Visual feedback
                                const callName = call.name;
                                const callArgs = call.args || {};
                                controller.enqueue(encoder.encode(`\n\n> 🛠️ **Tool Call**: \`${callName}\`\n> Args: \`${JSON.stringify(callArgs)}\`\n\n`));
                                
                                let functionResponse;
                                try {
                                    const serverId = toolServerMap.get(callName || '');
                                    
                                    if (serverId && callName) {
                                        const result = await mcpManager.callTool(serverId, callName, callArgs);
                                        functionResponse = {
                                            name: callName,
                                            response: { result }
                                        };
                                        controller.enqueue(encoder.encode(`\n> ✅ **Result**: \`${JSON.stringify(result).slice(0, 100) + (JSON.stringify(result).length > 100 ? "..." : "")}\`\n\n`));
                                    } else {
                                         functionResponse = {
                                            name: callName || 'unknown',
                                            response: { error: "Tool not found or server not active" }
                                        };
                                        controller.enqueue(encoder.encode(`\n> ❌ **Error**: Tool not found\n\n`));
                                    }
                                } catch (error: any) {
                                    console.error(`Error executing tool ${callName}:`, error);
                                    functionResponse = {
                                        name: callName || 'unknown',
                                        response: { error: error?.message || "Tool execution failed" }
                                    };
                                    controller.enqueue(encoder.encode(`\n> ❌ **Error**: ${error?.message || "Tool execution failed"}\n\n`));
                                }
                                
                                // Send function response back to the model
                                await processTurn(functionResponse);
                            }
                        }
                    } catch (chunkError: any) {
                        console.error("Error processing chunk:", chunkError);
                        controller.enqueue(encoder.encode(`\n\n⚠️ **청크 처리 오류**: ${chunkError?.message || "Unknown error"}\n`));
                    }
                }
            } catch (error: any) {
                console.error("Stream error:", error);
                const errorMessage = error?.message || error?.toString() || "Stream processing error";
                try {
                    controller.enqueue(encoder.encode(`\n\n❌ **에러 발생**: ${errorMessage}\n`));
                } catch (e) {
                    // If enqueue fails, just log it
                    console.error("Failed to enqueue error message:", e);
                }
                controller.error(error);
            }
        }

        try {
            await processTurn(lastMessage.text);
            controller.close();
        } catch (error: any) {
            console.error("Error in processTurn:", error);
            try {
                controller.enqueue(encoder.encode(`\n\n❌ **처리 오류**: ${error?.message || "Unknown error"}\n`));
            } catch (e) {
                console.error("Failed to enqueue final error:", e);
            }
            controller.error(error);
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    });

  } catch (error: any) {
    console.error("Chat error:", error);
    const errorMessage = error?.message || error?.toString() || "Internal Server Error";
    const errorStack = error?.stack;
    
    // Log full error details for debugging
    if (errorStack) {
      console.error("Error stack:", errorStack);
    }
    
    return NextResponse.json(
      { 
        error: errorMessage,
        details: process.env.NODE_ENV === 'development' ? errorStack : undefined
      },
      { status: 500 }
    );
  }
}
