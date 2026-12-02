import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr'
import { Hono } from 'hono'
import type { Context } from 'hono'
import type { User } from '@supabase/supabase-js'
import { saveProfile } from './storage.js'

// Login with Google or Discord through Supabase Auth. Only the backend talks to Supabase here:
// the tokens live in cookies that JavaScript in the browser cannot read.
export const auth = new Hono()

const FRONTEND_URL = 'http://localhost:3000'
const CALLBACK_URL = 'http://localhost:3001/auth/callback'
const PROVIDERS = ['google', 'discord'] as const

// A Supabase client that reads the login cookies of this request and writes new ones to the response.
// It uses the publishable key, never the secret key, so a logged-in user gets no extra rights.
function clientFor(c: Context) {
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => (parseCookieHeader(c.req.header('Cookie') ?? '') as { name: string; value: string }[]),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          const secured = { ...options, httpOnly: true, sameSite: 'lax' as const, path: '/' }
          c.header('Set-Cookie', serializeCookieHeader(name, value, secured), { append: true })
        }
      },
    },
  })
}

function toProfile(user: User) {
  const { full_name, name, avatar_url } = user.user_metadata
  const email = user.email ?? ''
  return { id: user.id, email, name: full_name ?? name ?? email, avatarUrl: avatar_url ?? null }
}

// Who is logged in on this request, or undefined. Supabase checks the token, so it cannot be faked.
export async function currentUser(c: Context) {
  const { data } = await clientFor(c).auth.getUser()
  return data.user ? toProfile(data.user) : undefined
}

auth.get('/login', async (c) => {
  const provider = PROVIDERS.find(name => name === c.req.query('provider'))
  if (!provider) return c.json({ error: 'Unknown provider' }, 400)
  const { data, error } = await clientFor(c).auth.signInWithOAuth({ provider, options: { redirectTo: CALLBACK_URL } })
  if (error) return c.json({ error: error.message }, 500)
  return c.redirect(data.url)
})

// Google or Discord send the user back here with a one-time code, which is swapped for the tokens.
auth.get('/callback', async (c) => {
  const code = c.req.query('code')
  if (!code) return c.redirect(FRONTEND_URL)
  // A profile lets others find this user by email and show their name and avatar.
  const { data } = await clientFor(c).auth.exchangeCodeForSession(code)
  if (data.user) await saveProfile(toProfile(data.user))
  return c.redirect(FRONTEND_URL)
})

auth.get('/me', async (c) => {
  const user = await currentUser(c)
  return c.json({ user: user ? { name: user.name, avatarUrl: user.avatarUrl } : null })
})

// POST, so that another website cannot log the user out with a simple link.
auth.post('/logout', async (c) => {
  await clientFor(c).auth.signOut()
  return c.body(null, 204)
})
