"use client";

import { useState, ComponentPropsWithoutRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Check, Copy, Bot, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessageProps {
  role: "user" | "model";
  text: string;
  isLast?: boolean;
  isLoading?: boolean;
}

type CodeProps = ComponentPropsWithoutRef<"code"> & {
  inline?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  node?: any;
};

function CodeBlock({ inline, className, children, ...props }: CodeProps) {
  const match = /language-(\w+)/.exec(className || "");
  const isMatch = match ? true : false;
  const [isCopied, setIsCopied] = useState(false);
  
  // 텍스트 내용 추출
  const codeContent = String(children).replace(/\n$/, "");

  const handleCopy = () => {
    navigator.clipboard.writeText(codeContent);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  if (!inline && isMatch) {
    return (
      <div className="relative my-4 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between px-3 py-2 bg-zinc-100 dark:bg-zinc-800 border-b border-zinc-200 dark:border-zinc-700">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {match![1]}
          </span>
          <button
            onClick={handleCopy}
            className="p-1 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors rounded"
            title="Copy code"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-green-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
        <SyntaxHighlighter
          style={vscDarkPlus as any}
          language={match![1]}
          PreTag="div"
          {...props}
          customStyle={{ margin: 0, borderRadius: 0 }}
        >
          {codeContent}
        </SyntaxHighlighter>
      </div>
    );
  }

  return (
    <code className={cn("bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 rounded text-sm font-mono text-zinc-800 dark:text-zinc-200", className)} {...props}>
      {children}
    </code>
  );
}

export function ChatMessage({ role, text, isLast, isLoading }: ChatMessageProps) {
  const isUser = role === "user";

  return (
    <div
      className={cn(
        "flex items-start gap-3 w-full",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
    >
      <div
        className={cn(
          "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
          isUser ? "bg-blue-600 text-white" : "bg-emerald-600 text-white"
        )}
      >
        {isUser ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
      </div>

      <div
        className={cn(
          "relative px-4 py-3 rounded-2xl max-w-[85%] md:max-w-[75%] text-sm leading-relaxed shadow-sm overflow-hidden",
          isUser
            ? "bg-blue-600 text-white rounded-tr-sm"
            : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-tl-sm"
        )}
      >
        {isUser ? (
          <div className="whitespace-pre-wrap">{text}</div>
        ) : (
          <div className="prose prose-sm dark:prose-invert max-w-none break-words">
             <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                code: CodeBlock as any
              }}
            >
              {text}
            </ReactMarkdown>
          </div>
        )}
        
        {role === "model" && isLoading && isLast && (
          <span className="inline-block w-1.5 h-4 ml-1 bg-current animate-pulse align-middle" />
        )}
      </div>
    </div>
  );
}
