import { createNodeWebSocket } from '@hono/node-ws'
import { Hono } from 'hono'

// The app lives in its own module: the WebSocket helper needs it, and boards.ts needs the helper.
// That way index.ts and boards.ts do not have to import each other.
export const app = new Hono()
export const { injectWebSocket, upgradeWebSocket, wss } = createNodeWebSocket({ app })

// A command is a few hundred bytes. The default limit of 100 MB would let anyone on a board
// flood everyone else; bigger messages now close the connection.
wss.options.maxPayload = 64 * 1024
