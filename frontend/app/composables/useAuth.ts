export interface User {
  name: string
  avatarUrl: string | null
}

// Who is logged in. The login itself happens in the backend; the browser only holds its cookies,
// so every request sends them along (credentials: 'include').
export function useAuth() {
  const apiBase = useRuntimeConfig().public.apiBase
  const api = $fetch.create({ baseURL: apiBase, credentials: 'include' })
  const user = useState<User | null>('user', () => null)

  async function load() {
    user.value = (await api<{ user: User | null }>('/auth/me')).user
  }

  // The browser leaves the app for Google or Discord, so this is a normal page change, not a request.
  function login(provider: 'google' | 'discord') {
    window.location.href = `${apiBase}/auth/login?provider=${provider}`
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    user.value = null
  }

  return { user: readonly(user), load, login, logout }
}
