<script setup lang="ts">
// Round profile picture; without one, the first letter of the name.
defineProps<{ name: string; avatarUrl: string | null }>()
</script>

<template>
  <img
    v-if="avatarUrl"
    :src="avatarUrl"
    :alt="name"
    :title="name"
    referrerpolicy="no-referrer"
    class="size-8 rounded-full"
  >
  <span
    v-else
    :title="name"
    class="flex size-8 items-center justify-center rounded-full bg-muted text-sm font-medium"
  >
    {{ name.charAt(0).toUpperCase() }}
  </span>
</template>
