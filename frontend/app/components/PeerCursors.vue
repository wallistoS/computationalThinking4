<script setup lang="ts">
import { MousePointer2 as PointerIcon } from '@lucide/vue'

// The cursors of everyone else, with their name. They arrive in canvas coordinates
// and are drawn in screen space, so they keep their size when zooming.
defineProps<{ offset: { x: number, y: number }, scale: number }>()
const { peers } = usePresence()
</script>

<template>
  <div class="pointer-events-none fixed inset-0 overflow-hidden">
    <template v-for="peer in peers" :key="peer.id">
      <div
        v-if="peer.cursor"
        class="absolute left-0 top-0"
        :style="{
          transform: `translate(${offset.x + peer.cursor.x * scale}px, ${offset.y + peer.cursor.y * scale}px)`,
          color: peerColor(peer.color),
        }"
      >
        <PointerIcon class="size-5 fill-current" />
        <span class="ml-4 whitespace-nowrap rounded px-1.5 py-0.5 text-xs text-white" :style="{ backgroundColor: peerColor(peer.color) }">
          {{ peer.user.name }}
        </span>
      </div>
    </template>
  </div>
</template>
