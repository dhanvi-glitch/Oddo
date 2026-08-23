// ============================================================
// Auth / Authorization Helpers (SQLite Local Mode)
// Owner: Yaksh
// ============================================================

import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import type { UserProfile } from '@/types'
import { scryptSync, randomBytes, timingSafeEqual } from 'crypto'

// ─── Custom Error Classes ─────────────────────────────────────

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// ─── Native Crypto Password Hashing ───────────────────────────

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, hash] = parts
  const verifyHash = scryptSync(password, salt, 64).toString('hex')
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verifyHash, 'hex'))
}

// ─── Session Management ───────────────────────────────────────

export const COOKIE_NAME = 'gt_session'
export const SESSION_EXPIRY_DAYS = 7

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS)

  await prisma.session.create({
    data: {
      token,
      userId,
      expiresAt,
    },
  })

  try {
    const cookieStore = await cookies()
    cookieStore.set(COOKIE_NAME, token, {
      httpOnly: true,
      expires: expiresAt,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
  } catch {
    // If called outside Next.js request scope, cookie can still be attached to response
  }

  return token
}

export async function destroySession(request?: NextRequest): Promise<void> {
  let token = request?.cookies.get(COOKIE_NAME)?.value

  if (!token) {
    try {
      const cookieStore = await cookies()
      token = cookieStore.get(COOKIE_NAME)?.value
      cookieStore.delete(COOKIE_NAME)
    } catch {
      // ignore outside request scope
    }
  }

  if (token) {
    await prisma.session.deleteMany({
      where: { token },
    })
  }
}

// ─── Core Auth Helpers for APIs ────────────────────────────────

export async function requireAuth(
  request: NextRequest
): Promise<{ userId: string }> {
  let token = request.cookies.get(COOKIE_NAME)?.value

  if (!token) {
    try {
      const cookieStore = await cookies()
      token = cookieStore.get(COOKIE_NAME)?.value
    } catch {
      // ignore
    }
  }

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please log in.')
  }

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  })

  if (!session || session.expiresAt < new Date()) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } })
    }
    throw new ApiError(401, 'Session has expired or is invalid. Please log in again.')
  }

  return { userId: session.userId }
}

export async function requireUser(
  request: NextRequest
): Promise<{ userId: string; user: UserProfile }> {
  const { userId } = await requireAuth(request)

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
  })

  if (!dbUser) {
    throw new ApiError(404, 'User profile not found.')
  }

  const user: UserProfile = {
    id: dbUser.id,
    email: dbUser.email,
    fullName: dbUser.fullName,
    avatarUrl: dbUser.avatarUrl,
    bio: dbUser.bio,
    preferredCurrency: dbUser.preferredCurrency as UserProfile['preferredCurrency'],
    isAdmin: dbUser.isAdmin,
    createdAt: dbUser.createdAt.toISOString(),
  }

  return { userId, user }
}

export async function requireTripOwnership(
  request: NextRequest,
  tripId: string
): Promise<{ userId: string }> {
  const { userId } = await requireAuth(request)

  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: { userId: true },
  })

  if (!trip) {
    throw new ApiError(404, 'Trip not found.')
  }

  if (trip.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to access this trip.')
  }

  return { userId }
}

export async function requireAdmin(
  request: NextRequest
): Promise<{ userId: string }> {
  const { user, userId } = await requireUser(request)

  if (!user.isAdmin) {
    throw new ApiError(403, 'Admin access required.')
  }

  return { userId }
}

// ─── API Response Helpers ─────────────────────────────────────

export function withErrorHandler<T = any>(
  handler: (request: NextRequest, context: { params: T }) => Promise<NextResponse>
) {
  return async (
    request: NextRequest,
    context?: { params?: T }
  ): Promise<NextResponse> => {
    try {
      return await handler(request, (context ?? { params: {} as T }) as { params: T })
    } catch (error: any) {
      if (error?.digest === 'DYNAMIC_SERVER_USAGE' || error?.message?.includes('DYNAMIC_SERVER_USAGE')) {
        throw error
      }

      if (error instanceof ApiError) {
        return NextResponse.json(
          { data: null, error: error.message },
          { status: error.statusCode }
        )
      }

      console.error('[API Error]', error)
      return NextResponse.json(
        { data: null, error: 'An unexpected server error occurred.' },
        { status: 500 }
      )
    }
  }
}

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data, error: null }, { status })
}

export function apiError(message: string, status = 400): NextResponse {
  return NextResponse.json({ data: null, error: message }, { status })
}
