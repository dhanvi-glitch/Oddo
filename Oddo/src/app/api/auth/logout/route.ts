// ============================================================
// Local Auth — Logout Endpoint
// Route: POST /api/auth/logout
// Owner: Yaksh
// ============================================================

import { NextRequest } from 'next/server'
import { destroySession, withErrorHandler, apiSuccess, COOKIE_NAME } from '@/lib/auth/helpers'

export const POST = withErrorHandler(async (request: NextRequest) => {
  await destroySession(request)

  const response = apiSuccess({ success: true })
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    expires: new Date(0),
    path: '/',
  })

  return response
})
