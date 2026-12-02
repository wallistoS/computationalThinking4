import { createClient } from '@supabase/supabase-js'

// The backend treats objects as plain JSON; it only relies on every object having an id.
export type BoardObject = { id: string } & Record<string, unknown>
export type Board = { id: string; name: string; createdAt: string }

// This module is the only place that knows about the database.
// The secret key stays in the backend; it must never reach the browser.
const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!)

// Postgres reports this code when a primary key already exists.
const DUPLICATE_KEY = '23505'

// Field names the frontend uses that are named differently in the tables.
const COLUMNS: Record<string, string> = { fontSize: 'font_size', createdAt: 'created_at' }
const FIELDS = Object.fromEntries(Object.entries(COLUMNS).map(([field, column]) => [column, field]))

function toRow(object: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(object).map(([key, value]) => [COLUMNS[key] ?? key, value]))
}

// Columns a variant does not have are empty (null) in the table; the frontend expects them to be missing.
function fromRow(row: Record<string, unknown>) {
  const fields = Object.entries(row).filter(([, value]) => value !== null)
  return Object.fromEntries(fields.map(([key, value]) => [FIELDS[key] ?? key, value]))
}

// The frontend already knows which board an object belongs to and draws them in list order.
function fromObjectRow({ board_id, created_at, ...row }: Record<string, unknown>) {
  return fromRow(row) as BoardObject
}

export async function getBoard(id: string) {
  const { data, error } = await supabase.from('boards').select().eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? (fromRow(data) as Board) : undefined
}

// Returns undefined if a board with this id already exists.
export async function insertBoard(board: Pick<Board, 'id' | 'name'>) {
  const { data, error } = await supabase.from('boards').insert(board).select().single()
  if (error?.code === DUPLICATE_KEY) return undefined
  if (error) throw new Error(error.message)
  return fromRow(data) as Board
}

export async function renameBoard(id: string, name: string) {
  const { data, error } = await supabase.from('boards').update({ name }).eq('id', id).select().maybeSingle()
  if (error) throw new Error(error.message)
  return data ? (fromRow(data) as Board) : undefined
}

// The database deletes the objects on the board as well (on delete cascade).
export async function deleteBoard(id: string) {
  const { data, error } = await supabase.from('boards').delete().eq('id', id).select()
  if (error) throw new Error(error.message)
  return data.length > 0
}

export async function listObjects(boardId: string) {
  // Oldest first, so newer objects are drawn on top.
  const { data, error } = await supabase.from('objects').select().eq('board_id', boardId).order('created_at')
  if (error) throw new Error(error.message)
  return data.map(fromObjectRow)
}

// Returns undefined if an object with this id already exists.
export async function insertObject(boardId: string, object: BoardObject) {
  const { data, error } = await supabase.from('objects').insert({ ...toRow(object), board_id: boardId }).select().single()
  if (error?.code === DUPLICATE_KEY) return undefined
  if (error) throw new Error(error.message)
  return fromObjectRow(data)
}

export async function updateObject(id: string, { id: _ignored, ...changes }: Record<string, unknown>) {
  const { data, error } = await supabase.from('objects').update(toRow(changes)).eq('id', id).select().maybeSingle()
  if (error) throw new Error(error.message)
  return data ? fromObjectRow(data) : undefined
}

export async function deleteObject(id: string) {
  const { data, error } = await supabase.from('objects').delete().eq('id', id).select()
  if (error) throw new Error(error.message)
  return data.length > 0
}

// ---- Profiles and members ----

export type Profile = { id: string; email: string; name: string; avatarUrl: string | null }
export type Member = { name: string; avatarUrl: string | null }

// Emails are stored in lower case, so the search can compare them exactly (no patterns).
// Called on every login, so name and avatar stay up to date.
export async function saveProfile({ id, email, name, avatarUrl }: Profile) {
  const { error } = await supabase.from('profiles').upsert({ id, email: email.toLowerCase(), name, avatar_url: avatarUrl })
  if (error) throw new Error(error.message)
}

export async function findProfileByEmail(email: string) {
  const { data, error } = await supabase.from('profiles').select('id').eq('email', email.toLowerCase()).maybeSingle()
  if (error) throw new Error(error.message)
  return data?.id as string | undefined
}

export async function isMember(boardId: string, userId: string) {
  const { data, error } = await supabase.from('board_members').select('user_id').match({ board_id: boardId, user_id: userId })
  if (error) throw new Error(error.message)
  return data.length > 0
}

// Adding someone who is already a member changes nothing.
export async function addMember(boardId: string, userId: string) {
  const { error } = await supabase.from('board_members').upsert({ board_id: boardId, user_id: userId })
  if (error) throw new Error(error.message)
}

// The boards a user is a member of, newest first, each with the names and avatars of all members.
export async function listBoardsOf(userId: string, onlyBoardId?: string) {
  let query = supabase
    .from('boards')
    .select('id, name, created_at, mine:board_members!inner(user_id), board_members(profiles(name, avatar_url))')
    .eq('mine.user_id', userId)
    .order('created_at', { ascending: false })
  if (onlyBoardId) query = query.eq('id', onlyBoardId)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data.map(({ id, name, created_at, board_members }) => ({
    id,
    name,
    createdAt: created_at,
    members: (board_members as unknown as { profiles: { name: string; avatar_url: string | null } }[])
      .map(({ profiles }) => ({ name: profiles.name, avatarUrl: profiles.avatar_url }) as Member),
  }))
}
