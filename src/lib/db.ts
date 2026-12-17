import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/* ONE CONNECTION PER INSTANCE (2026-12-17): on Vercel every serverless instance opened Prisma's default pool
   (num_cpus × 2 + 1 connections). Several instances — and the warm instances of the deployments just replaced — together
   passed the database's connection limit ("too many connections"), and every request fell back to a signed-out visitor.
   Prisma's serverless guidance: connection_limit=1 per instance. A short pool_timeout makes a busy moment wait briefly
   instead of failing. Values already in the URL are kept; nothing else in it is touched or logged. */
export function pooledUrl(raw: string | undefined): string | undefined {
  if (!raw || !/^postgres(ql)?:\/\//i.test(raw)) return raw // sqlite (local) or a prisma+postgres:// pooled URL: as it is
  try {
    const u = new URL(raw)
    if (!u.searchParams.has('connection_limit')) u.searchParams.set('connection_limit', process.env.DB_CONNECTION_LIMIT || '1')
    if (!u.searchParams.has('pool_timeout')) u.searchParams.set('pool_timeout', '15')
    return u.toString()
  } catch {
    return raw
  }
}

const url = process.env.NODE_ENV === 'production' ? pooledUrl(process.env.DATABASE_URL) : undefined

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(url ? { datasourceUrl: url } : {}),
    /* every query was written to the production log — time on every request (founder, 2026-12-13): only problems are logged now */
    log: process.env.NODE_ENV === 'production' ? ['warn', 'error'] : ['query'],
  })

/* keep ONE client per instance in production too (a hot module reload or a second import must never open a second pool) */
globalForPrisma.prisma = db
