# Implementation Plan

[Overview]
Convert Emily AI from a Slack-based Express app to a Next.js web application with SQLite storage, real-time streaming UI, and Braintrust integration for AI experimentation.

This implementation transforms the existing Emily AI chatbot into a standalone web application designed as a testing ground for Braintrust platform exploration. The app will serve as a playground for testing AI agent implementations, tracing, logging, and debugging Braintrust features. The architecture prioritizes clear separation of concerns to facilitate easy experimentation with different AI providers, models, and agent patterns.

The core migration involves:
1. Replacing Express with Next.js App Router (React Server Components + API Routes)
2. Replacing MongoDB with SQLite using better-sqlite3 and Drizzle ORM
3. Removing Slack-specific code and building a modern chat web UI
4. Implementing real-time streaming with Server-Sent Events (SSE)
5. Designing for future agentic capabilities using OpenAI Agents SDK
6. Integrating Braintrust for observability and experimentation

Emily's personality will be preserved but refined to be more natural and human-like, reducing the overuse of goth-themed puns and allowing her personality to emerge more organically through conversation rather than explicit references.

[Types]
Define TypeScript interfaces for chat messages, conversations, streaming events, and Braintrust integration.

```typescript
// src/types/chat.ts
interface Message {
  id: string;
  conversationId: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  createdAt: Date;
  metadata?: Record<string, unknown>; // For Braintrust trace IDs, tool calls, etc.
}

interface Conversation {
  id: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

// src/types/streaming.ts
interface StreamChunk {
  type: 'text' | 'tool_call' | 'tool_result' | 'done' | 'error';
  content: string;
  metadata?: {
    toolName?: string;
    toolCallId?: string;
    traceId?: string;
  };
}

interface StreamingState {
  isStreaming: boolean;
  currentMessageId: string | null;
  buffer: string;
  error: string | null;
}

// src/types/braintrust.ts
interface BraintrustConfig {
  apiKey: string;
  projectName: string;
  enableLogging: boolean;
  enableTracing: boolean;
}

interface TraceMetadata {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
}

// src/types/agent.ts
interface AgentConfig {
  model: string;
  systemPrompt: string;
  tools?: ToolDefinition[];
  maxTurns?: number;
  temperature?: number;
}

interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  handler: (params: unknown) => Promise<unknown>;
}
```

[Files]
Create a new Next.js project structure within the existing repository, organized for clear separation between UI, API, AI logic, and Braintrust integration.

**New Directory Structure:**
```
emily-ai-webapp/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout with providers
│   │   ├── page.tsx                  # Main chat interface
│   │   ├── globals.css               # Tailwind + custom styles
│   │   └── api/
│   │       ├── chat/
│   │       │   └── route.ts          # Streaming chat endpoint
│   │       ├── conversations/
│   │       │   └── route.ts          # CRUD for conversations
│   │       └── messages/
│   │           └── route.ts          # Message history endpoint
│   │
│   ├── components/                   # React components
│   │   ├── chat/
│   │   │   ├── ChatContainer.tsx     # Main chat wrapper
│   │   │   ├── MessageList.tsx       # Scrollable message list
│   │   │   ├── MessageBubble.tsx     # Individual message display
│   │   │   ├── StreamingMessage.tsx  # Handles streaming text display
│   │   │   ├── TypingIndicator.tsx   # Animated typing dots
│   │   │   └── ChatInput.tsx         # Message input with send button
│   │   ├── sidebar/
│   │   │   ├── Sidebar.tsx           # Conversation list sidebar
│   │   │   ├── ConversationItem.tsx  # Individual conversation link
│   │   │   └── NewChatButton.tsx     # Create new conversation
│   │   └── ui/
│   │       ├── Button.tsx            # Reusable button component
│   │       ├── Input.tsx             # Reusable input component
│   │       └── ScrollArea.tsx        # Custom scroll container
│   │
│   ├── lib/                          # Core business logic
│   │   ├── db/
│   │   │   ├── index.ts              # Database connection
│   │   │   ├── schema.ts             # Drizzle schema definitions
│   │   │   └── migrations/           # SQL migration files
│   │   ├── ai/
│   │   │   ├── emily.ts              # Emily agent configuration
│   │   │   ├── prompts.ts            # System prompts
│   │   │   ├── completion.ts         # OpenAI completion wrapper
│   │   │   └── streaming.ts          # Stream handling utilities
│   │   └── braintrust/
│   │       ├── client.ts             # Braintrust client setup
│   │       ├── logger.ts             # Logging utilities
│   │       └── tracer.ts             # Tracing utilities
│   │
│   ├── hooks/                        # React hooks
│   │   ├── useChat.ts                # Chat state and streaming
│   │   ├── useConversations.ts       # Conversation management
│   │   └── useScrollToBottom.ts      # Auto-scroll behavior
│   │
│   └── types/                        # TypeScript definitions
│       ├── chat.ts
│       ├── streaming.ts
│       ├── braintrust.ts
│       └── agent.ts
│
├── public/
│   └── emily_ai.png                  # Keep existing Emily avatar
│
├── drizzle.config.ts                 # Drizzle ORM configuration
├── tailwind.config.ts                # Tailwind configuration
├── next.config.js                    # Next.js configuration
├── package.json                      # New dependencies
├── tsconfig.json                     # TypeScript configuration
└── .env.local.example                # Environment variables template
```

**Files to preserve from existing project:**
- `public/assets/images/emily_ai_512.png` → `emily-ai-webapp/public/emily_ai.png`
- `.gitignore` → Update for Next.js patterns

**Files that will be deprecated (kept for reference):**
- All files in `javascript/` directory
- `app.js`
- Existing HTML files

[Functions]
Define key functions for streaming, database operations, and Braintrust integration.

**New Functions:**

`src/lib/ai/streaming.ts`:
- `createStreamingResponse(messages: Message[], config: AgentConfig): ReadableStream<Uint8Array>` - Creates SSE stream from OpenAI
- `parseStreamChunk(chunk: string): StreamChunk` - Parses SSE data into typed chunks
- `handleStreamError(error: Error, stream: TransformStream): void` - Graceful error handling in streams

`src/lib/ai/completion.ts`:
- `createCompletion(messages: Message[], config: AgentConfig): Promise<Message>` - Non-streaming fallback
- `buildMessages(conversationId: string, userMessage: string): Promise<Message[]>` - Assembles message history with system prompt

`src/lib/ai/emily.ts`:
- `getEmilyConfig(): AgentConfig` - Returns Emily's agent configuration
- `getSystemPrompt(): string` - Returns Emily's refined system prompt

`src/lib/db/index.ts`:
- `getDb(): BetterSqlite3.Database` - Returns singleton database connection
- `initializeDb(): void` - Creates tables if not exists

`src/lib/db/schema.ts` (Drizzle schema with query functions):
- `createConversation(title?: string): Conversation`
- `getConversation(id: string): Conversation | null`
- `getAllConversations(): Conversation[]`
- `deleteConversation(id: string): void`
- `createMessage(conversationId: string, role: string, content: string): Message`
- `getMessages(conversationId: string): Message[]`
- `updateConversationTimestamp(id: string): void`

`src/lib/braintrust/client.ts`:
- `initBraintrust(): void` - Initialize Braintrust client
- `getBraintrustClient(): Braintrust` - Get singleton client

`src/lib/braintrust/logger.ts`:
- `logCompletion(input: Message[], output: Message, metadata: TraceMetadata): void` - Log to Braintrust
- `logError(error: Error, context: Record<string, unknown>): void` - Log errors

`src/lib/braintrust/tracer.ts`:
- `startTrace(name: string): Span` - Start a new trace span
- `endTrace(span: Span, metadata?: Record<string, unknown>): void` - End and record span

`src/hooks/useChat.ts`:
- `useChat(conversationId: string)` - Hook returning `{ messages, sendMessage, isStreaming, streamingContent, error }`

`src/hooks/useConversations.ts`:
- `useConversations()` - Hook returning `{ conversations, createConversation, deleteConversation, isLoading }`

`src/app/api/chat/route.ts`:
- `POST(request: Request): Response` - Main streaming chat endpoint

**Modified Functions (conceptual migration from existing):**

`javascript/mongodb/chatStore.js` → `src/lib/db/schema.ts`:
- `readChatHistory()` → `getMessages(conversationId)` - Now uses SQLite
- `appendToChatHistory()` → `createMessage(conversationId, role, content)` - Now uses SQLite
- `deleteChat()` → `deleteConversation(id)` - Now uses SQLite

`javascript/openai/completion.js` → `src/lib/ai/completion.ts`:
- `getCompletion()` → `createStreamingResponse()` - Now streams via SSE
- `byeCompletion()` → Removed (no longer needed, users can delete conversations via UI)

[Classes]
This implementation uses functional patterns with React hooks and TypeScript rather than classes, aligning with modern React and Next.js conventions.

**React Components (functional with hooks):**

`ChatContainer` - Main chat interface container
- Props: `{ conversationId: string }`
- State: Uses `useChat` hook internally
- Responsibilities: Orchestrates MessageList, StreamingMessage, TypingIndicator, ChatInput

`MessageList` - Renders conversation history
- Props: `{ messages: Message[], streamingContent?: string }`
- Features: Virtual scrolling consideration for long conversations, auto-scroll to bottom

`StreamingMessage` - Handles real-time text display during streaming
- Props: `{ content: string, isComplete: boolean }`
- Features: Character-by-character or word-by-word reveal, cursor animation

`TypingIndicator` - Shows Emily is "thinking"
- Props: `{ isVisible: boolean }`
- Features: Three-dot animation, appears before streaming starts

`ChatInput` - Message composition and submission
- Props: `{ onSubmit: (message: string) => void, disabled: boolean }`
- Features: Textarea with auto-resize, submit on Enter (shift+Enter for newline), disabled during streaming

`Sidebar` - Conversation navigation
- Props: `{ conversations: Conversation[], activeId: string, onSelect: (id: string) => void, onCreate: () => void, onDelete: (id: string) => void }`

[Dependencies]
Core dependencies for Next.js, SQLite, AI integration, and Braintrust.

**New package.json dependencies:**

```json
{
  "dependencies": {
    "next": "^14.1.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "openai": "^4.28.0",
    "braintrust": "^0.0.148",
    "better-sqlite3": "^9.4.3",
    "drizzle-orm": "^0.29.3",
    "nanoid": "^5.0.4",
    "clsx": "^2.1.0",
    "tailwind-merge": "^2.2.1"
  },
  "devDependencies": {
    "@types/node": "^20.11.16",
    "@types/react": "^18.2.52",
    "@types/react-dom": "^18.2.18",
    "@types/better-sqlite3": "^7.6.8",
    "typescript": "^5.3.3",
    "tailwindcss": "^3.4.1",
    "postcss": "^8.4.35",
    "autoprefixer": "^10.4.17",
    "drizzle-kit": "^0.20.14"
  }
}
```

**Environment Variables (.env.local.example):**
```
# OpenAI
OPENAI_API_KEY=your_openai_api_key

# Braintrust
BRAINTRUST_API_KEY=your_braintrust_api_key
BRAINTRUST_PROJECT_NAME=jessica-emily-ai

# Optional: Model configuration
OPENAI_MODEL=gpt-5.2-2025-12-11
```

**Removed dependencies (from original):**
- `express` - Replaced by Next.js
- `mongoose` - Replaced by Drizzle + better-sqlite3
- `mongodb` - Replaced by SQLite
- `axios` - Using native fetch in Next.js

[Testing]
Testing strategy focused on streaming behavior, database operations, and Braintrust integration.

**Manual Testing Approach (given local dev focus):**

1. **Streaming Quality Testing:**
   - Verify smooth text appearance without flicker
   - Test typing indicator timing (appears immediately, disappears when text starts)
   - Validate scroll behavior during streaming
   - Test error handling mid-stream
   - Compare against slow network conditions (throttle in DevTools)

2. **Database Testing:**
   - Create/read/delete conversations
   - Message persistence across page refreshes
   - Handle SQLite file corruption gracefully

3. **Braintrust Integration Testing:**
   - Verify traces appear in Braintrust dashboard
   - Check metadata accuracy (tokens, latency, model)
   - Test logging behavior with/without API key

**Future Test Files (optional, not in initial scope):**
```
emily-ai-webapp/
├── __tests__/
│   ├── lib/
│   │   ├── db.test.ts          # Database operations
│   │   └── streaming.test.ts   # Stream parsing
│   └── components/
│       └── StreamingMessage.test.tsx  # Streaming display
```

[Implementation Order]
Sequential implementation steps designed to build functionality incrementally with testable checkpoints.

**Phase 1: Project Foundation (Steps 1-3)**

1. **Initialize Next.js Project**
   - Create new Next.js app with TypeScript in `emily-ai-webapp/` directory
   - Configure Tailwind CSS with dark mode
   - Set up project structure (empty directories)
   - Create `.env.local.example` with required variables
   - Copy Emily avatar image to public folder

2. **Set Up SQLite Database**
   - Install better-sqlite3 and drizzle-orm
   - Create database connection singleton (`src/lib/db/index.ts`)
   - Define Drizzle schema for conversations and messages (`src/lib/db/schema.ts`)
   - Create drizzle.config.ts for migrations
   - Test: Verify database file creation and basic CRUD

3. **Create Type Definitions**
   - Define all TypeScript interfaces in `src/types/`
   - Message, Conversation, StreamChunk, StreamingState
   - BraintrustConfig, TraceMetadata
   - AgentConfig, ToolDefinition

**Phase 2: Core AI Logic (Steps 4-6)**

4. **Implement Emily's Configuration**
   - Create refined system prompt in `src/lib/ai/prompts.ts`
   - Create Emily agent config in `src/lib/ai/emily.ts`
   - Design prompt to be more natural, less pun-heavy

5. **Build Non-Streaming Completion First**
   - Create `src/lib/ai/completion.ts` with basic OpenAI call
   - Test end-to-end: user message → OpenAI → response
   - Verify database storage of messages

6. **Implement Streaming Infrastructure**
   - Create `src/lib/ai/streaming.ts` with SSE stream creation
   - Build stream chunk parser
   - Implement error handling within streams
   - Create the `/api/chat/route.ts` endpoint

**Phase 3: Real-Time Streaming UI (Steps 7-10) - CRITICAL SECTION**

7. **Build Streaming Display Components**

   **TypingIndicator Component (`src/components/chat/TypingIndicator.tsx`):**
   ```
   - Three animated dots with staggered bounce animation
   - CSS animation using @keyframes for smooth, continuous motion
   - Fade in/out transitions (150ms ease-in-out)
   - Appears IMMEDIATELY when user sends message
   - Disappears when first streaming chunk arrives
   ```

   **StreamingMessage Component (`src/components/chat/StreamingMessage.tsx`):**
   ```
   - Receives streaming content as prop (string that grows)
   - Does NOT animate individual characters (this causes flicker)
   - Simply renders the full current content
   - Optional: Blinking cursor at end (CSS animation, not JS)
   - Key insight: The "streaming effect" comes from the content prop updating, 
     not from component-level animation
   ```

8. **Implement useChat Hook with Streaming**

   **State Machine Approach:**
   ```
   States:
   1. IDLE - No activity, input enabled
   2. SENDING - User submitted, waiting for connection
   3. RECEIVING - Stream connected, chunks arriving
   4. ERROR - Something went wrong
   
   Transitions:
   IDLE → SENDING: User clicks send
   SENDING → RECEIVING: First chunk received (hide typing indicator, show streaming)
   RECEIVING → IDLE: Stream complete (done event)
   SENDING/RECEIVING → ERROR: Network or API error
   ERROR → IDLE: User dismisses or retries
   ```

   **Streaming Implementation Details:**
   ```typescript
   // Key implementation points in useChat.ts:
   
   // 1. Use fetch with ReadableStream
   const response = await fetch('/api/chat', {
     method: 'POST',
     body: JSON.stringify({ conversationId, message }),
   });
   
   // 2. Get reader from response body
   const reader = response.body?.getReader();
   const decoder = new TextDecoder();
   
   // 3. Process chunks WITHOUT buffering delays
   while (true) {
     const { done, value } = await reader.read();
     if (done) break;
     
     const text = decoder.decode(value, { stream: true });
     // Parse SSE format: "data: {...}\n\n"
     const lines = text.split('\n');
     for (const line of lines) {
       if (line.startsWith('data: ')) {
         const data = JSON.parse(line.slice(6));
         if (data.type === 'text') {
           // IMMEDIATELY update state - no setTimeout, no requestAnimationFrame
           setStreamingContent(prev => prev + data.content);
         }
       }
     }
   }
   ```

   **Critical Anti-Patterns to Avoid:**
   ```
   ❌ DO NOT: Use setTimeout to "animate" characters
   ❌ DO NOT: Buffer chunks before displaying
   ❌ DO NOT: Use requestAnimationFrame for text updates
   ❌ DO NOT: Split content into characters and animate each
   ❌ DO NOT: Add artificial delays between updates
   
   ✓ DO: Update state immediately as chunks arrive
   ✓ DO: Let React's batching handle render optimization
   ✓ DO: Use CSS for any visual effects (cursor, transitions)
   ✓ DO: Keep the streaming content in a single string state
   ```

9. **Build API Streaming Endpoint**

   **Server-Sent Events Format (`/api/chat/route.ts`):**
   ```typescript
   // Proper SSE implementation:
   
   export async function POST(request: Request) {
     const { conversationId, message } = await request.json();
     
     // Create a TransformStream for SSE
     const encoder = new TextEncoder();
     const stream = new TransformStream();
     const writer = stream.writable.getWriter();
     
     // Start OpenAI stream
     const openaiStream = await openai.chat.completions.create({
       model: 'gpt-4-turbo-preview',
       messages: [...], // Built from history + system prompt
       stream: true,
     });
     
     // Process in background
     (async () => {
       let fullContent = '';
       try {
         for await (const chunk of openaiStream) {
           const content = chunk.choices[0]?.delta?.content || '';
           if (content) {
             fullContent += content;
             // Send SSE formatted data
             await writer.write(
               encoder.encode(`data: ${JSON.stringify({ type: 'text', content })}\n\n`)
             );
           }
         }
         // Save complete message to database
         await createMessage(conversationId, 'assistant', fullContent);
         await writer.write(encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`));
       } catch (error) {
         await writer.write(
           encoder.encode(`data: ${JSON.stringify({ type: 'error', content: error.message })}\n\n`)
         );
       } finally {
         await writer.close();
       }
     })();
     
     return new Response(stream.readable, {
       headers: {
         'Content-Type': 'text/event-stream',
         'Cache-Control': 'no-cache',
         'Connection': 'keep-alive',
       },
     });
   }
   ```

10. **Smooth Scroll Behavior**

    **Auto-Scroll Requirements:**
    ```
    - Scroll to bottom when new message added
    - Continue scrolling during streaming (follow the text)
    - STOP auto-scroll if user manually scrolls up
    - Resume auto-scroll if user scrolls back to bottom
    
    Implementation in useScrollToBottom.ts:
    - Track if user is "near bottom" (within 100px)
    - Use IntersectionObserver on a sentinel element at bottom
    - scrollIntoView({ behavior: 'smooth' }) for new messages
    - scrollIntoView({ behavior: 'auto' }) during streaming (no animation lag)
    ```

**Phase 4: Complete UI (Steps 11-13)**

11. **Build Static UI Components**
    - MessageBubble - Styled message with avatar, timestamp
    - MessageList - Container with scroll area
    - ChatInput - Textarea with submit button
    - Button, Input base components

12. **Build Conversation Management**
    - Sidebar with conversation list
    - New chat button
    - Delete conversation (with confirmation)
    - useConversations hook
    - API routes for `/api/conversations`

13. **Assemble Main Chat Interface**
    - ChatContainer bringing everything together
    - Main page.tsx layout
    - Responsive design (sidebar collapses on mobile)
    - Dark theme styling refinement

**Phase 5: Braintrust Integration (Steps 14-16)**

14. **Set Up Braintrust Client**
    - Install braintrust package
    - Create client singleton in `src/lib/braintrust/client.ts`
    - Handle missing API key gracefully (app works without it)

15. **Implement Logging**
    - Create logger utilities in `src/lib/braintrust/logger.ts`
    - Log completions with full metadata
    - Include conversation context for debugging

16. **Add Tracing**
    - Create tracer utilities in `src/lib/braintrust/tracer.ts`
    - Wrap API calls in trace spans
    - Record latency, token counts, model info
    - Test: Verify traces appear in Braintrust dashboard

**Phase 6: Polish and Documentation (Steps 17-18)**

17. **Refine Emily's Personality**
    - Update system prompt for more natural conversation
    - Test conversations and iterate on prompt
    - Remove explicit personality references, let it emerge naturally

18. **Final Testing and README**
    - Test full user flow
    - Update README with new setup instructions
    - Document Braintrust integration
    - Create example .env.local

---

## Detailed Streaming Implementation Reference

### Why Streaming is Hard

The challenge with streaming chat isn't the technology—it's avoiding common pitfalls that make the experience feel janky:

1. **Character Animation Trap**: Many developers try to "animate" streaming by showing characters one at a time with delays. This creates a typewriter effect that:
   - Feels artificial and slow
   - Introduces unnecessary CPU usage
   - Can fall behind the actual stream, creating a backlog

2. **Buffering Issues**: Some implementations buffer chunks and release them periodically. This:
   - Creates visible "jumps" in text
   - Defeats the purpose of streaming
   - Adds latency

3. **State Update Coalescing**: React batches state updates, which is usually good, but can cause:
   - Multiple chunks to appear at once
   - Inconsistent timing

### The Correct Mental Model

```
Server sends: "The" -> "quick" -> "brown" -> "fox"
                ↓         ↓          ↓         ↓
Client state:  "The"   "Thequick" "Thequickbrown" "Thequickbrownfox"
                ↓         ↓          ↓         ↓
React renders: Once per update, showing accumulated text
```

The "streaming effect" is an emergent property of:
1. Fast network delivering chunks
2. Immediate state updates
3. React's efficient re-rendering

We don't CREATE the streaming effect—we just don't BLOCK it.

### Typing Indicator Timing

```
Timeline:
[User clicks send]
     ↓
[Show typing indicator] (immediate, within same event handler)
     ↓
[Fetch begins]
     ↓
[~200-500ms network latency]
     ↓
[First chunk arrives]
     ↓
[Hide typing indicator, show StreamingMessage] (same state update)
     ↓
[More chunks arrive...]
     ↓
[Stream completes]
     ↓
[Convert streaming content to permanent message]
```

### Error Handling

```
Scenarios to handle:
1. Network failure before stream starts → Show error, allow retry
2. Network failure mid-stream → Save partial content, show error
3. API rate limit → Show friendly message about waiting
4. Malformed response → Log error, show generic message
5. User navigates away mid-stream → Clean up, abort fetch
```

### Performance Considerations

```
DO:
- Use a single string state for streaming content (no array of chunks)
- Let React batch renders naturally
- Use CSS transitions for any visual polish
- Clean up AbortController on unmount

DON'T:
- Create new message objects on every chunk
- Force synchronous updates
- Use refs to bypass React state (tempting but leads to bugs)
- Forget to handle component unmount during stream
```
