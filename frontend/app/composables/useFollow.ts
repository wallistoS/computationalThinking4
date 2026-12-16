// Shares this window's view with the others, and can follow someone else's view.
// Sent is the middle of the window in canvas coordinates: (innerWidth / 2 - offset.x) / scale.
// Following turns it back: offset.x = innerWidth / 2 - x * scale. So the same spot is in the middle,
// no matter how big either window is.
export function useFollow(offset: Ref<{ x: number, y: number }>, scale: Ref<number>) {
  const { peers, send } = usePresence()
  const followingId = ref<string | null>(null)
  const followed = computed(() => peers.value.find(peer => peer.id === followingId.value))

  watch([offset, scale], () => {
    const x = (window.innerWidth / 2 - offset.value.x) / scale.value
    const y = (window.innerHeight / 2 - offset.value.y) / scale.value
    send({ type: 'viewport', x, y, scale: scale.value })
  }, { immediate: true })

  // Runs when following starts and whenever the followed window moves.
  // If they leave the board, there is nobody to follow anymore.
  watch(() => followed.value?.viewport, (viewport) => {
    if (!followed.value) followingId.value = null
    if (!viewport) return
    scale.value = viewport.scale
    offset.value = { x: window.innerWidth / 2 - viewport.x * viewport.scale, y: window.innerHeight / 2 - viewport.y * viewport.scale }
  })

  // Clicking the avatar of whoever is followed already stops following.
  function follow(peerId: string) {
    followingId.value = followingId.value === peerId ? null : peerId
  }

  function unfollow() {
    followingId.value = null
  }

  return { followingId: readonly(followingId), follow, unfollow }
}
