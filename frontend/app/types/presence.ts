import type { Member } from './board'

// The middle of a window in canvas coordinates, plus its zoom.
// The middle, not the corner: windows have different sizes, and following should keep
// the same thing in the middle of the screen.
export interface Viewport { x: number, y: number, scale: number }

// Another window that has the same board open. The same person can be here twice.
export interface Peer {
  id: string
  user: Member
  color: number
  cursor?: { x: number, y: number }
  viewport?: Viewport
  selectedId?: string
}

// What someone does on the board without changing it. It is sent to the others, never saved.
// x and y are canvas coordinates, so a cursor points at the same spot for everyone.
export type Action =
  | { type: 'cursor', x: number, y: number }
  | { type: 'cursor-hide' }
  | ({ type: 'viewport' } & Viewport)
  | { type: 'select', id: string | null }

// What the server says about who is here. Actions of others arrive with the id of their window.
export type PresenceMessage =
  | { type: 'welcome', self: Peer, peers: Peer[] }
  | { type: 'join', peer: Peer }
  | { type: 'leave', peerId: string }
  | (Action & { peerId: string })
