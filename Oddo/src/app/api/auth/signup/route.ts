// ============================================================
// Local Auth — Signup Endpoint
// Route: POST /api/auth/signup
// Owner: Yaksh
// ============================================================

import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  hashPassword,
  createSession,
  withErrorHandler,
  apiSuccess,
  ApiError,
  COOKIE_NAME,
  SESSION_EXPIRY_DAYS,
} from '@/lib/auth/helpers'
import { signUpSchema } from '@/lib/validation/user.schema'

export const POST = withErrorHandler(async (request: NextRequest) => {
  const body = await request.json()

  const result = signUpSchema.safeParse(body)
  if (!result.success) {
    throw new ApiError(400, result.error.errors[0].message)
  }

  const { email, password, fullName } = result.data

  // Check if email already exists
  const existingUser = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  })

  if (existingUser) {
    throw new ApiError(409, 'An account with this email address already exists.')
  }

  const passwordHash = hashPassword(password)

  // Create local user in database
  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      fullName,
      passwordHash,
    },
  })

  // Create local session
  const token = await createSession(user.id)

  const response = apiSuccess({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
    },
  }, 201)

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
