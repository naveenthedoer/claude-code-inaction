# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Code style

Use comments sparingly. Only comment complex code.

## Commands

```bash
# First-time setup
npm run setup          # install deps + prisma generate + prisma migrate dev

# Development
npm run dev            # Next.js dev server with turbopack at localhost:3000
npm run dev:daemon     # Same, but runs in background, logs to logs.txt

# Build & lint
npm run build
npm run lint

# Tests
npm test               # run all vitest tests
npm test -- src/lib/__tests__/file-system.test.ts   # run a single test file

# Database
npm run db:reset       # drop and recreate the SQLite DB
npx prisma studio      # browse the database
```

## Architecture

UIGen is an AI-powered React component generator. Users describe a component in a chat panel and Claude generates/edits files in a virtual file system, which are then previewed live in an iframe.

### Request flow

1. User sends a message in `ChatInterface` → Vercel AI SDK `useChat` hook posts to `/api/chat`
2. `POST /api/chat/route.ts` reconstructs a `VirtualFileSystem` from the serialized `files` payload, calls `streamText` with two tools: `str_replace_editor` and `file_manager`
3. The AI calls those tools to create/edit/delete files on the server-side VFS
4. Tool calls stream back to the client; `ChatContext.onToolCall` dispatches each one to `FileSystemContext.handleToolCall`, which mutates the client-side VFS
5. `PreviewFrame` watches `refreshTrigger` from `FileSystemContext`. On each change it calls `createImportMap` + `createPreviewHTML` (in `src/lib/transform/jsx-transformer.ts`), then sets the iframe's `srcdoc`

### Key abstractions

- **`VirtualFileSystem`** (`src/lib/file-system.ts`) — in-memory tree of files/directories. All AI edits go through this; nothing is written to disk. Exposes `serialize()` / `deserializeFromNodes()` for persistence and network transport.
- **`FileSystemContext`** (`src/lib/contexts/file-system-context.tsx`) — React context wrapping VirtualFileSystem with state management and `handleToolCall` dispatcher.
- **`ChatContext`** (`src/lib/contexts/chat-context.tsx`) — thin wrapper around `useChat` from `@ai-sdk/react`, wiring up tool calls and anonymous work tracking.
- **JSX transformer** (`src/lib/transform/jsx-transformer.ts`) — uses `@babel/standalone` to transpile TSX/JSX in the browser. `createImportMap` builds a native ES module import map using blob URLs, with `esm.sh` for third-party packages.
- **`MockLanguageModel`** (`src/lib/provider.ts`) — used automatically when `ANTHROPIC_API_KEY` is absent; returns static streaming responses so the app works without an API key. Production model is `claude-haiku-4-5`.

### AI tools

The AI is given two tools (defined in `src/lib/tools/`):
- `str_replace_editor` — `view`, `create`, `str_replace`, `insert` commands on the VFS
- `file_manager` — `rename`, `delete` commands on the VFS

### Database

The database schema is defined in `prisma/schema.prisma`. Reference it whenever you need to understand the structure of data stored in the database.

### Auth & persistence

- JWT-based auth stored in an `httpOnly` cookie (`src/lib/auth.ts`). No third-party auth library.
- SQLite via Prisma (`prisma/schema.prisma`). Prisma client is generated to `src/generated/prisma`.
- `Project` rows store `messages` (JSON array) and `data` (serialized VFS nodes) as text columns.
- Anonymous users' work is tracked in `src/lib/anon-work-tracker.ts` (localStorage) so it can be saved on sign-up.
- Authenticated users are always redirected to `/<projectId>` (handled in `src/app/[projectId]/page.tsx`).

### Preview conventions

The preview expects a `/App.jsx` (or `/App.tsx`, `/index.jsx`) as the entry point. All local imports inside generated code must use the `@/` alias (e.g. `@/components/Button`). Tailwind CSS is loaded from CDN inside the preview iframe — do not use hardcoded styles in generated components.
