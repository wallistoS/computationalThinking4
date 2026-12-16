import type { Command } from '~/types/canvas-object'
import type { Action, PresenceMessage } from '~/types/presence'

// The only place that knows about the WebSocket. One connection, to the board that is open.
let socket: WebSocket | null = null

export function useLive() {
  const { apiBase } = useRuntimeConfig().public

  // Opens the connection to a board; onMessage runs for every message the server sends.
  // The browser sends the login cookies along, so the backend checks membership in the handshake.
  function connect(boardId: string, onMessage: (message: Command | PresenceMessage) => void) {
    disconnect()
    const ws = new WebSocket(`${apiBase.replace(/^http/, 'ws')}/boards/${boardId}/live`)
    socket = ws
    ws.onmessage = event => onMessage(JSON.parse(event.data))
    return new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve()
      ws.onerror = () => reject(new Error('Live connection failed'))
    })
  }

  function send(message: Command | Action) {
    socket?.send(JSON.stringify(message))
  }

  function disconnect() {
    socket?.close()
    socket = null
  }

  return { connect, send, disconnect }
}
