<script setup lang="ts">
import { LogOut as LogOutIcon } from '@lucide/vue'

// Top right of the overview: login buttons, or avatar, name and logout once logged in.
// The overview page loads the user, because it also decides whether boards are shown.
const { user, login, logout } = useAuth()
</script>

<template>
  <div v-if="user" class="flex items-center gap-3">
    <UserAvatar :name="user.name" :avatar-url="user.avatarUrl" />
    <span class="text-sm font-medium">{{ user.name }}</span>
    <Button variant="ghost" size="sm" @click="logout">
      <LogOutIcon />
      Abmelden
    </Button>
  </div>
  <div v-else class="flex items-center gap-2">
    <Button variant="outline" size="sm" @click="login('google')">
      Mit Google anmelden
    </Button>
    <Button variant="outline" size="sm" @click="login('discord')">
      Mit Discord anmelden
    </Button>
  </div>
</template>
