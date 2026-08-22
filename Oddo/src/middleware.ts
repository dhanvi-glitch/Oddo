// ============================================================
// Next.js Middleware — Route Protection (Local Cookie Mode)
// Owner: Yaksh
// ============================================================
// Protected routes: /(dashboard)/**, /admin/**
// Public routes:    /login, /signup, /share/**, /api/share/**
// ============================================================

import { NextRequest, NextResponse } from 'next/server'

export function middleware(request: NextRequest) {
  const sessionToken = request.cookies.get('gt_session')?.value
  const { pathname } = request.nextUrl

  // ── Protected Routes Check ───────────────────────────────────
  const isProtectedRoute =
    pathname.startsWith('/dashboard') ||
    pathname.startsWith('/trips') ||
    pathname.startsWith('/discover') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/admin')

  if (isProtectedRoute && !sessionToken) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.searchParams.set('redirectTo', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // ── Auth Pages Check (Redirect logged-in users to dashboard) ─
  const isAuthRoute = pathname === '/login' || pathname === '/signup'

  if (isAuthRoute && sessionToken) {
    const dashboardUrl = request.nextUrl.clone()
    dashboardUrl.pathname = '/dashboard'
    return NextResponse.redirect(dashboardUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all routes EXCEPT:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public folder files
     * - /share/** (public itinerary view)
     * - /api/share/** (public share API)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$|share|api/share).*)',
  ],
}
