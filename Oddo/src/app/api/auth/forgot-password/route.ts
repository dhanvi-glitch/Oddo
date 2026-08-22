// ============================================================
// Local Auth — Forgot Password Endpoint
// Route: POST /api/auth/forgot-password
// Owner: Yaksh
// ============================================================

import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { withErrorHandler, apiSuccess, ApiError } from '@/lib/auth/helpers'
import { randomBytes } from 'crypto'

export const POST = withErrorHandler(async (request: NextRequest) => {
  const { email } = await request.json()

  if (!email) {
    throw new ApiError(400, 'Email address is required.')
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  })

  if (!user) {
    // Return mock success to prevent email enumeration
    return apiSuccess({
      message: 'If the email exists, a reset link was generated.',
      localMode: true,
      resetUrl: null,
    })
  }

  // Generate local reset token valid for 1 hour
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date()
  expiresAt.setHours(expiresAt.getHours() + 1)

  await prisma.passwordResetToken.create({
    data: {
      token,
      userId: user.id,
      expiresAt,
    },
  })

  const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001'}/login?reset=success&token=${token}`

  return apiSuccess({
    message: 'Password reset link generated successfully (Local Demo Mode).',
    localMode: true,
    resetUrl,
  })
})
