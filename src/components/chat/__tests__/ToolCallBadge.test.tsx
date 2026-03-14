import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { getFilename, getToolLabel, ToolCallBadge } from "../ToolCallBadge";

afterEach(() => {
  cleanup();
});

// --- getFilename ---

test("getFilename returns empty string for empty input", () => {
  expect(getFilename("")).toBe("");
});

test("getFilename returns the last path segment", () => {
  expect(getFilename("/src/components/Button.tsx")).toBe("Button.tsx");
});

test("getFilename handles filename without directory", () => {
  expect(getFilename("App.jsx")).toBe("App.jsx");
});

test("getFilename handles trailing slash gracefully", () => {
  expect(getFilename("/src/components/")).toBe("components");
});

// --- getToolLabel ---

test("getToolLabel: str_replace_editor create", () => {
  expect(getToolLabel("str_replace_editor", { command: "create", path: "/App.tsx" })).toBe("Creating App.tsx");
});

test("getToolLabel: str_replace_editor str_replace", () => {
  expect(getToolLabel("str_replace_editor", { command: "str_replace", path: "/App.tsx" })).toBe("Editing App.tsx");
});

test("getToolLabel: str_replace_editor insert", () => {
  expect(getToolLabel("str_replace_editor", { command: "insert", path: "/App.tsx" })).toBe("Editing App.tsx");
});

test("getToolLabel: str_replace_editor view", () => {
  expect(getToolLabel("str_replace_editor", { command: "view", path: "/App.tsx" })).toBe("Viewing App.tsx");
});

test("getToolLabel: str_replace_editor undo_edit", () => {
  expect(getToolLabel("str_replace_editor", { command: "undo_edit", path: "/App.tsx" })).toBe("Undoing changes in App.tsx");
});

test("getToolLabel: str_replace_editor unknown command falls back to Editing", () => {
  expect(getToolLabel("str_replace_editor", { command: "unknown", path: "/App.tsx" })).toBe("Editing App.tsx");
});

test("getToolLabel: str_replace_editor no path uses 'file'", () => {
  expect(getToolLabel("str_replace_editor", { command: "create" })).toBe("Creating file");
});

test("getToolLabel: file_manager rename", () => {
  expect(getToolLabel("file_manager", { command: "rename", path: "/old.tsx" })).toBe("Renaming old.tsx");
});

test("getToolLabel: file_manager delete", () => {
  expect(getToolLabel("file_manager", { command: "delete", path: "/old.tsx" })).toBe("Deleting old.tsx");
});

test("getToolLabel: file_manager unknown command returns toolName", () => {
  expect(getToolLabel("file_manager", { command: "unknown", path: "/old.tsx" })).toBe("file_manager");
});

test("getToolLabel: unknown tool returns toolName", () => {
  expect(getToolLabel("some_other_tool", { command: "create" })).toBe("some_other_tool");
});

// --- ToolCallBadge component ---

test("ToolCallBadge shows spinner when state is call", () => {
  render(
    <ToolCallBadge
      toolName="str_replace_editor"
      args={{ command: "create", path: "/App.tsx" }}
      state="call"
    />
  );
  expect(screen.getByTestId("status-spinner")).toBeDefined();
  expect(screen.queryByTestId("status-dot")).toBeNull();
  expect(screen.getByText("Creating App.tsx")).toBeDefined();
});

test("ToolCallBadge shows spinner when state is partial-call", () => {
  render(
    <ToolCallBadge
      toolName="str_replace_editor"
      args={{ command: "str_replace", path: "/components/Button.tsx" }}
      state="partial-call"
    />
  );
  expect(screen.getByTestId("status-spinner")).toBeDefined();
  expect(screen.queryByTestId("status-dot")).toBeNull();
  expect(screen.getByText("Editing Button.tsx")).toBeDefined();
});

test("ToolCallBadge shows green dot when state is result", () => {
  render(
    <ToolCallBadge
      toolName="str_replace_editor"
      args={{ command: "create", path: "/App.tsx" }}
      state="result"
    />
  );
  expect(screen.getByTestId("status-dot")).toBeDefined();
  expect(screen.queryByTestId("status-spinner")).toBeNull();
  expect(screen.getByText("Creating App.tsx")).toBeDefined();
});

test("ToolCallBadge shows friendly label for file_manager delete", () => {
  render(
    <ToolCallBadge
      toolName="file_manager"
      args={{ command: "delete", path: "/src/old.tsx" }}
      state="result"
    />
  );
  expect(screen.getByText("Deleting old.tsx")).toBeDefined();
});

test("ToolCallBadge shows friendly label for file_manager rename", () => {
  render(
    <ToolCallBadge
      toolName="file_manager"
      args={{ command: "rename", path: "/src/Button.tsx" }}
      state="call"
    />
  );
  expect(screen.getByText("Renaming Button.tsx")).toBeDefined();
});

test("ToolCallBadge falls back to 'file' when no path provided", () => {
  render(
    <ToolCallBadge
      toolName="str_replace_editor"
      args={{ command: "view" }}
      state="result"
    />
  );
  expect(screen.getByText("Viewing file")).toBeDefined();
});

test("ToolCallBadge handles null/undefined args gracefully", () => {
  render(
    <ToolCallBadge
      toolName="str_replace_editor"
      args={{}}
      state="result"
    />
  );
  expect(screen.getByText("Editing file")).toBeDefined();
});
