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
