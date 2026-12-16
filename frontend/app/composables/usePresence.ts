import type { Action, Peer, PresenceMessage } from '~/types/presence'

// Who else has this board open, and what they are doing: cursor, view and selection.
// The server tells it; this composable only keeps it and sends this window's own actions.
export function usePresence() {
  const live = useLive()
  const self = useState<Peer | null>('self', () => null)
  const peers = useState<Peer[]>('peers', () => [])

  function receive(message: PresenceMessage) {
    if (message.type === 'welcome') {
      self.value = message.self
      peers.value = message.peers
    }
    else if (message.type === 'join') peers.value = [...peers.value, message.peer]
    else if (message.type === 'leave') peers.value = peers.value.filter(peer => peer.id !== message.peerId)
    else peers.value = peers.value.map(peer => (peer.id === message.peerId ? { ...peer, ...changesOf(message) } : peer))
  }

  // What an action changes about the peer who did it.
  function changesOf(action: Action): Partial<Peer> {
    if (action.type === 'cursor') return { cursor: { x: action.x, y: action.y } }
    if (action.type === 'cursor-hide') return { cursor: undefined }
    if (action.type === 'viewport') return { viewport: { x: action.x, y: action.y, scale: action.scale } }
    return { selectedId: action.id ?? undefined }
  }

  function reset() {
    self.value = null
    peers.value = []
  }

  // Who has this object selected, if it is someone else. Then it is locked for this window.
  function lockedBy(objectId: string) {
    return peers.value.find(peer => peer.selectedId === objectId)
  }

  return { self: readonly(self), peers: readonly(peers), receive, reset, lockedBy, send: (action: Action) => live.send(action) }
}
