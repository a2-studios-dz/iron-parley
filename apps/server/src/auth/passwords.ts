import { compare, hash } from 'bcryptjs'

const rounds = () => {
  const n = Number(process.env.BCRYPT_ROUNDS ?? 10)
  return Number.isFinite(n) ? Math.max(4, Math.min(14, n)) : 10
}

export const hashPassword = (password: string): Promise<string> => hash(password, rounds())

export const verifyPassword = (password: string, digest: string): Promise<boolean> =>
  compare(password, digest)
