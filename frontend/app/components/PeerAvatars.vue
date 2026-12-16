<script setup lang="ts">
// Top right: this window ("Du") and everyone else on the board. Clicking someone follows them.
defineProps<{ followingId: string | null }>()
const emit = defineEmits<{ follow: [peerId: string] }>()
const { self, peers } = usePresence()
</script>

<template>
  <div v-if="self" class="fixed right-6 top-6 flex items-center gap-3 rounded-xl border bg-white px-3 py-2 shadow-lg">
    <span class="flex items-center gap-2" :title="`Du (${self.user.name})`">
      <PeerAvatar :user="self.user" :color="peerColor(self.color)" />
      <span class="text-xs font-medium text-muted-foreground">Du</span>
    </span>
    <template v-if="peers.length">
      <span class="h-6 w-px bg-border" />
      <button
        v-for="peer in peers"
        :key="peer.id"
        type="button"
        class="rounded-full transition-transform hover:scale-110"
        :class="peer.id === followingId ? 'scale-110 outline-2 outline-offset-4 outline-dashed' : ''"
        :style="{ outlineColor: peerColor(peer.color) }"
        :title="peer.id === followingId ? `${peer.user.name} nicht mehr folgen` : `${peer.user.name} folgen`"
        @click="emit('follow', peer.id)"
      >
        <PeerAvatar :user="peer.user" :color="peerColor(peer.color)" />
      </button>
    </template>
  </div>
</template>
