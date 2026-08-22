// ============================================================
// Supabase Server Client
// Owner: Yaksh
// ============================================================
// Use this in:
//   - Route Handlers (src/app/api/**)
//   - Server Components
//   - Server Actions
//   - middleware.ts
//
// Uses @supabase/ssr createServerClient which reads/writes
// cookies from the Next.js request context.
// ============================================================

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { CookieOptions } from '@supabase/ssr'

function validateConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (
    !url ||
    url.includes('your-project-ref') ||
    url.includes('YOUR_PROJECT_REF') ||
    !anonKey ||
    anonKey.includes('your-anon-key') ||
    anonKey.includes('YOUR_SUPABASE_ANON_KEY')
  ) {
    throw new Error(
      'Supabase is not configured. Please set valid values for NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.'
    )
  }
}

/**
 * Creates a Supabase server client that properly handles
 * cookie-based session management in Next.js App Router.
 *
 * Call inside Route Handlers and Server Components.
 */
export async function createSupabaseServerClient() {
  validateConfig()
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          } catch {
            // setAll called from a Server Component — safe to ignore
          }
        },
      },
    }
  )
}

/**
 * Creates a Supabase server client with the Service Role Key.
 * Use ONLY for privileged server-side operations (e.g., admin tasks).
 * NEVER expose service role key to the browser.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (
    !url ||
    url.includes('your-project-ref') ||
    url.includes('YOUR_PROJECT_REF') ||
    !serviceKey ||
    serviceKey.includes('your-service-role') ||
    serviceKey.includes('YOUR_SUPABASE_SERVICE_ROLE_KEY')
  ) {
    throw new Error(
      'Supabase Admin Client is not configured. Please set valid values for NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    )
  }

  const { createClient } = require('@supabase/supabase-js')
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
