'use client'

// ============================================================
// Supabase Browser Client
// Owner: Yaksh
// ============================================================
// Use this in Client Components and browser hooks.
// Uses @supabase/ssr createBrowserClient for proper cookie
// handling compatible with Next.js App Router.
// ============================================================

import { createBrowserClient } from '@supabase/ssr'

export function createSupabaseBrowserClient() {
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

  return createBrowserClient(url, anonKey)
}
