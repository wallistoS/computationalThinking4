// A board holds objects; every object belongs to exactly one board.
export interface Board {
  id: string
  name: string
  createdAt: string
  members: Member[]
}

// Someone who may see a board in their overview.
export interface Member {
  name: string
  avatarUrl: string | null
}
