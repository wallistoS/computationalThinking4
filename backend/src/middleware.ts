import { createMiddleware } from 'hono/factory'
import { currentUser, FRONTEND_URL } from './auth.js'
import { isMember, type Member } from './storage.js'

// Middleware runs before the route. It either stops the request with an error,
// or lets it through with next(). What it found out is stored on the context (c.set).
export type Env = { Variables: { user: Member } }

// Authentication: who are you? Without a login, no board or object route runs.
export const requireLogin = createMiddleware<Env>(async (c, next) => {
  const user = await currentUser(c)
  if (!user) return c.json({ error: 'Not logged in' }, 401)
  c.set('user', user)
  await next()
})

// Authorization: may you touch this board? Only its members may.
// 404 instead of 403: someone who is not a member does not even learn that the board exists.
export const requireBoardMember = createMiddleware<Env>(async (c, next) => {
  if (!(await isMember(c.req.param('id')!, c.get('user').id))) return c.json({ error: 'Board not found' }, 404)
  await next()
})

// WebSockets are not protected by CORS: any page on the same site (another localhost port,
// another subdomain) could open one, and the browser would send the login cookies along.
// The browser always sets the Origin header, so only connections from our own frontend get through.
export const requireFrontendOrigin = createMiddleware<Env>(async (c, next) => {
  if (c.req.header('origin') !== FRONTEND_URL) return c.json({ error: 'Origin not allowed' }, 403)
  await next()
})
