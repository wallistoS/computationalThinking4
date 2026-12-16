import type { WSContext } from 'hono/ws'
import { upgradeWebSocket } from './app.js'
import { broadcast, isLockedFor, join, leave, type Peer } from './rooms.js'
import { type BoardObject, deleteObject, insertObject, type Member, updateObject } from './storage.js'

// A command is one change to the objects on a board. The frontend sends it, the backend
// passes it on to everyone else on the board and saves it.
type Command =
  | { type: 'create', object: BoardObject }
  | { type: 'update', id: string, changes: Record<string, unknown> }
  | { type: 'delete', id: string }

// An action is what someone does on the board without changing it. It is passed on, never saved.
// x and y are canvas coordinates; for the viewport they are the middle of the window.
type Action =
  | { type: 'cursor', x: number, y: number }
  | { type: 'cursor-hide' }
  | { type: 'viewport', x: number, y: number, scale: number }
  | { type: 'select', id: string | null }

// Only these fields may be changed. Everything else in an update is ignored,
// otherwise an update with "board_id" would move the object onto another board.
const EDITABLE = ['x', 'y', 'width', 'height', 'text', 'fontSize', 'bold', 'color']

// Updates are saved once an object has not changed for SAVE_DELAY,
// so dragging does not write to the database once per pixel.
// The key contains the board, so a command sent on one board never mixes with changes on another.
const SAVE_DELAY = 300
const pendingUpdates = new Map<string, { changes: Record<string, unknown>, timer: ReturnType<typeof setTimeout> }>()

const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value)

// Returns undefined for anything that is not a valid command or action.
function parse(data: unknown): Command | Action | undefined {
  let command
  try {
    command = JSON.parse(String(data))
  }
  catch {
    return undefined
  }
  if (command.type === 'cursor' && isNumber(command.x) && isNumber(command.y)) return { type: 'cursor', x: command.x, y: command.y }
  if (command.type === 'cursor-hide') return { type: 'cursor-hide' }
  if (command.type === 'viewport' && isNumber(command.x) && isNumber(command.y) && isNumber(command.scale)) {
    return { type: 'viewport', x: command.x, y: command.y, scale: command.scale }
  }
  if (command.type === 'select' && (typeof command.id === 'string' || command.id === null)) return { type: 'select', id: command.id }
  if (command.type === 'create' && typeof command.object?.id === 'string') return { type: 'create', object: command.object }
  if (command.type === 'delete' && typeof command.id === 'string') return { type: 'delete', id: command.id }
  if (command.type === 'update' && typeof command.id === 'string' && typeof command.changes === 'object') {
    const changes = Object.fromEntries(Object.entries(command.changes).filter(([key]) => EDITABLE.includes(key)))
    return { type: 'update', id: command.id, changes }
  }
  return undefined
}

// Collects the changes per object and saves them together once nothing changed for SAVE_DELAY.
function scheduleUpdate(boardId: string, id: string, changes: Record<string, unknown>) {
  const key = `${boardId}:${id}`
  const pending = pendingUpdates.get(key)
  clearTimeout(pending?.timer)
  const merged = { ...pending?.changes, ...changes }
  const timer = setTimeout(() => {
    pendingUpdates.delete(key)
    updateObject(boardId, id, merged).catch(console.error)
  }, SAVE_DELAY)
  pendingUpdates.set(key, { changes: merged, timer })
}

async function save(boardId: string, command: Command) {
  if (command.type === 'create') await insertObject(boardId, command.object)
  if (command.type === 'update') scheduleUpdate(boardId, command.id, command.changes)
  if (command.type === 'delete') {
    const key = `${boardId}:${command.id}`
    clearTimeout(pendingUpdates.get(key)?.timer)
    pendingUpdates.delete(key)
    await deleteObject(boardId, command.id)
  }
}

// The server remembers the latest action of every window, so newcomers see it right away.
// Returns false if the action is not allowed: nobody may select what someone else has selected.
function remember(boardId: string, ws: WSContext, peer: Peer, action: Action) {
  if (action.type === 'cursor') peer.cursor = { x: action.x, y: action.y }
  if (action.type === 'cursor-hide') peer.cursor = undefined
  if (action.type === 'viewport') peer.viewport = { x: action.x, y: action.y, scale: action.scale }
  if (action.type === 'select') {
    if (action.id && isLockedFor(boardId, ws, action.id)) return false
    peer.selectedId = action.id ?? undefined
  }
  return true
}

function isCommand(message: Command | Action): message is Command {
  return message.type === 'create' || message.type === 'update' || message.type === 'delete'
}

// The WebSocket route. requireLogin and requireBoardMember already checked the handshake,
// so whoever gets here is a member of the board. Each connection is one window: one peer.
export const live = upgradeWebSocket((c) => {
  const boardId = c.req.param('id')!
  const user: Member = c.get('user')
  let peer: Peer
  return {
    onOpen: (_event, ws) => {
      peer = join(boardId, ws, user)
    },
    onClose: (_event, ws) => leave(boardId, ws),
    onMessage: (event, ws) => {
      const message = parse(event.data)
      if (!message) return
      if (!isCommand(message)) {
        if (remember(boardId, ws, peer, message)) broadcast(boardId, ws, { ...message, peerId: peer.id })
        return
      }
      // A locked object may only be changed by whoever selected it.
      if (message.type !== 'create' && isLockedFor(boardId, ws, message.id)) return
      broadcast(boardId, ws, message)
      // A failed save must not crash the server, so the error is only logged.
      save(boardId, message).catch(console.error)
    },
  }
})
