export interface User {
  id: number
  name: string
  email: string
  role: 'user' | 'admin'
}

export interface Session {
  user: User
  token: string
}

export const artworks = ['festival', 'sunset', 'cricket', 'comedy', 'pottery', 'tech', 'dance', 'run', 'jazz'] as const
export type Artwork = typeof artworks[number]

export interface EventDetails {
  id: number
  version: number
  code: string
  name: string
  venue: string
  category: string
  startsAt: string
  price: number
  seatsAvailable: number
  artwork: Artwork
}

export interface Booking {
  id: number
  tickets: number
  unitPrice: number
  totalPrice: number
  bookedAt: string
  status: 'confirmed' | 'cancelled'
  event: EventDetails
}
