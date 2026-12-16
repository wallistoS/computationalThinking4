import type { WSContext } from 'hono/ws'
import type { Member } from './storage.js'

// One window that has a board open. The same person can be on a board twice, in two windows,
// so every window gets its own id, color, cursor and selection.
// The user comes from the login on the server, never from what the client says.
export type Peer = {
  id: string
  user: Member
  color: number
  cursor?: { x: number, y: number }
  viewport?: { x: number, y: number, scale: number }
  selectedId?: string
}

// One room per board: the open connections of everyone who has the board open right now.
const rooms = new Map<string, Map<WSContext, Peer>>()

function peersOf(boardId: string) {
  return rooms.get(boardId) ?? new Map<WSContext, Peer>()
}

function send(ws: WSContext, message: object) {
  ws.send(JSON.stringify(message))
}

// Sends the message to everyone on the board except whoever sent it.
export function broadcast(boardId: string, sender: WSContext, message: object) {
  for (const ws of peersOf(boardId).keys()) {
    if (ws !== sender) send(ws, message)
  }
}

// The newcomer learns who is already there, everyone else learns who came.
export function join(boardId: string, ws: WSContext, user: Member) {
  const peers = peersOf(boardId)
  const usedColors = new Set([...peers.values()].map(peer => peer.color))
  let color = 0
  while (usedColors.has(color)) color++
  const peer: Peer = { id: crypto.randomUUID(), user, color }
  send(ws, { type: 'welcome', self: peer, peers: [...peers.values()] })
  broadcast(boardId, ws, { type: 'join', peer })
  peers.set(ws, peer)
  rooms.set(boardId, peers)
  return peer
}

export function leave(boardId: string, ws: WSContext) {
  const peers = peersOf(boardId)
  const peer = peers.get(ws)
  if (!peer) return
  peers.delete(ws)
  if (peers.size === 0) rooms.delete(boardId)
  broadcast(boardId, ws, { type: 'leave', peerId: peer.id })
}

// An object someone else has selected is locked: only they may change it.
export function isLockedFor(boardId: string, ws: WSContext, objectId: string) {
  for (const [other, peer] of peersOf(boardId)) {
    if (other !== ws && peer.selectedId === objectId) return true
  }
  return false
}

// For the overview: which people are on the board right now. Two windows count as one person.
export function onlineUserIds(boardId: string) {
  return [...new Set([...peersOf(boardId).values()].map(peer => peer.user.id))]
}
