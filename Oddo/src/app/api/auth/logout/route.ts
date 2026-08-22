// ============================================================
// Local Auth — Logout Endpoint
// Route: POST /api/auth/logout
// Owner: Yaksh
// ============================================================

import { NextRequest } from 'next/server'
import { destroySession, withErrorHandler, apiSuccess } from '@/lib/auth/helpers'

export const POST = withErrorHandler(async (request: NextRequest) => {
  await destroySession()
  return apiSuccess({ success: true })
})
