<script setup lang="ts">
import type { Member } from '~/types/board'

// A round picture of someone, or their first letter, with a ring in their color.
defineProps<{ user: Member, color: string }>()
</script>

<template>
  <img
    v-if="user.avatarUrl"
    referrerpolicy="no-referrer"
    :src="user.avatarUrl"
    alt=""
    class="size-8 rounded-full ring-2 ring-offset-2"
    :style="{ '--tw-ring-color': color }"
  >
  <span
    v-else
    class="flex size-8 items-center justify-center rounded-full bg-muted text-sm ring-2 ring-offset-2"
    :style="{ '--tw-ring-color': color }"
  >{{ user.name[0] }}</span>
</template>
