<script setup lang="ts">
// Lies on top of every object someone else has selected: a frame in their color and their name.
// It also catches the clicks, so the object is locked here until they select something else.
const { objects } = useBoard()
const { peers } = usePresence()

const locked = computed(() => peers.value.flatMap((peer) => {
  const object = objects.value.find(object => object.id === peer.selectedId)
  return object ? [{ peer, object }] : []
}))
</script>

<template>
  <div
    v-for="{ peer, object } in locked"
    :key="peer.id"
    class="absolute cursor-not-allowed outline-2"
    :style="{
      left: `${object.x}px`,
      top: `${object.y}px`,
      width: `${object.width}px`,
      height: `${object.height}px`,
      outlineStyle: 'solid',
      outlineColor: peerColor(peer.color),
    }"
    :title="`${peer.user.name} bearbeitet das gerade`"
  >
    <span
      class="absolute -top-6 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs text-white"
      :style="{ backgroundColor: peerColor(peer.color) }"
    >{{ peer.user.name }}</span>
  </div>
</template>
