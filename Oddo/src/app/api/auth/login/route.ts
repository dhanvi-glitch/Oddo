// ============================================================
// Local Auth — Login Endpoint
// Route: POST /api/auth/login
// Owner: Yaksh
// ============================================================

import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  verifyPassword,
  createSession,
  withErrorHandler,
  apiSuccess,
  ApiError,
  COOKIE_NAME,
  SESSION_EXPIRY_DAYS,
} from '@/lib/auth/helpers'
import { signInSchema } from '@/lib/validation/user.schema'

export const POST = withErrorHandler(async (request: NextRequest) => {
  const body = await request.json()

  const result = signInSchema.safeParse(body)
  if (!result.success) {
    throw new ApiError(400, result.error.errors[0].message)
  }

  const { email, password } = result.data

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  })

  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new ApiError(401, 'Invalid email or password. Please try again.')
  }

  // Create session and set cookie
  const token = await createSession(user.id)

  const response = apiSuccess({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    },
  })

  const expiresAt = new Date()
  expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS)

  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    expires: expiresAt,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  })

  return response
})
