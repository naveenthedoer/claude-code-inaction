"use client";

import { Loader2 } from "lucide-react";

export function getFilename(path: string): string {
  if (!path) return "";
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
}

export function getToolLabel(toolName: string, args: Record<string, any>): string {
  const filename = getFilename(args?.path ?? "");
  const display = filename || "file";

  if (toolName === "str_replace_editor") {
    switch (args?.command) {
      case "create":     return `Creating ${display}`;
      case "str_replace":return `Editing ${display}`;
      case "insert":     return `Editing ${display}`;
      case "view":       return `Viewing ${display}`;
      case "undo_edit":  return `Undoing changes in ${display}`;
      default:           return `Editing ${display}`;
    }
  }

  if (toolName === "file_manager") {
    switch (args?.command) {
      case "rename": return `Renaming ${display}`;
      case "delete": return `Deleting ${display}`;
      default:       return toolName;
    }
  }

  return toolName;
}

interface ToolCallBadgeProps {
  toolName: string;
  args: Record<string, any>;
  state: "call" | "partial-call" | "result";
}

export function ToolCallBadge({ toolName, args, state }: ToolCallBadgeProps) {
  const label = getToolLabel(toolName, args ?? {});
  const isDone = state === "result";

  return (
    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs border border-neutral-200">
      {isDone ? (
        <div data-testid="status-dot" className="w-2 h-2 rounded-full bg-emerald-500" />
      ) : (
        <Loader2 data-testid="status-spinner" className="w-3 h-3 animate-spin text-blue-600" />
      )}
      <span className="text-neutral-700">{label}</span>
    </div>
  );
}
