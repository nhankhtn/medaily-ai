import type { IncomingMessage, ServerResponse } from "node:http"
import { getRequestListener } from "@hono/node-server"
import { app } from "../src/http/app.js"

/**
 * The Vercel entry point. `vercel.json` rewrites every path here, so the Hono
 * app sees the original URL and routes it itself.
 *
 * Node runtime, not Edge: the checkpointer speaks the Postgres wire protocol.
 * That is also why this is a Node request listener and not `hono/vercel`:
 * Vercel invokes a default export as `(req, res)`, and `hono/vercel`'s handler
 * takes a web `Request` and returns a `Response` it never writes to `res` —
 * every request then hangs until the function times out.
 *
 * `@hono/node-server` 2 no longer ships `./vercel`, so the same listener the
 * old adapter wrapped is used directly.
 */
export const config = { runtime: "nodejs" }

const listener = getRequestListener(app.fetch)

export default function handle(req: IncomingMessage, res: ServerResponse) {
  return listener(req, res)
}
