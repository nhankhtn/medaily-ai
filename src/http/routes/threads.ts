import { Hono } from "hono"
import { z } from "zod"
import { checkpointer } from "../../infra/checkpointer.js"
import { graph } from "../../services/agent/graph.js"
import { requireToken } from "../middleware/auth.js"

const ownerId = z.uuid()

function threadState(values: unknown): {
  userId?: unknown
  messages?: unknown
  decision?: unknown
} {
  if (!values || typeof values !== "object") return {}
  const record = values as Record<string, unknown>
  return { userId: record.userId, messages: record.messages, decision: record.decision }
}

/**
 * Reading a thread back out of the checkpointer is the proof that memory stuck:
 * a fresh process, no browser state, and the conversation is still there.
 *
 * A thread belongs to the person stored on its state. The service token alone
 * is not enough to read or drop someone else's conversation.
 */
export const threads = new Hono()
  .use("*", requireToken)
  .get("/:id", async (c) => {
    const userId = ownerId.safeParse(c.req.query("userId"))
    if (!userId.success) return c.json({ error: "invalid_input" }, 400)

    const threadId = c.req.param("id")
    const snapshot = await graph().getState({ configurable: { thread_id: threadId } })
    const state = threadState(snapshot.values)

    if (!snapshot.createdAt || state.userId !== userId.data) {
      return c.json({ error: "not_found" }, 404)
    }

    const messages: unknown = state.messages ?? []
    const decision: unknown = state.decision ?? null
    return c.json({
      threadId,
      createdAt: snapshot.createdAt,
      messages,
      decision,
    })
  })
  .delete("/:id", async (c) => {
    const userId = ownerId.safeParse(c.req.query("userId"))
    if (!userId.success) return c.json({ error: "invalid_input" }, 400)

    const threadId = c.req.param("id")
    const snapshot = await graph().getState({ configurable: { thread_id: threadId } })
    if (snapshot.createdAt && threadState(snapshot.values).userId !== userId.data) {
      return c.json({ error: "not_found" }, 404)
    }

    await checkpointer().deleteThread(threadId)
    return c.json({ ok: true })
  })
