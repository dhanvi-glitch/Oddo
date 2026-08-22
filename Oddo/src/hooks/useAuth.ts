'use client'

// ============================================================
// useAuth Hook (Local Auth Mode)
// Owner: Dhanvi / Yaksh
// ============================================================

import { useEffect, useState, useCallback } from 'react'
import {
  signInUser,
  signUpUser,
  signOutUser,
  resetPasswordForEmail,
  getCurrentUser,
} from '@/lib/api/auth'
import type { SignUpInput, SignInInput } from '@/lib/validation/user.schema'
import { useRouter } from 'next/navigation'

export function useAuth() {
  const [user, setUser] = useState<any | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  const fetchUser = useCallback(async () => {
    try {
      setIsLoading(true)
      const u = await getCurrentUser()
      setUser(u)
    } catch {
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUser()
  }, [fetchUser])

  const login = useCallback(
    async (input: SignInInput) => {
      const data = await signInUser(input)
      await fetchUser()
      router.refresh()
      return data
    },
    [router, fetchUser]
  )

  const signup = useCallback(
    async (input: SignUpInput) => {
      const data = await signUpUser(input)
      await fetchUser()
      router.refresh()
      return data
    },
    [router, fetchUser]
  )

  const logout = useCallback(async () => {
    await signOutUser()
    setUser(null)
    router.push('/login')
    router.refresh()
  }, [router])

  const forgotPassword = useCallback(async (email: string) => {
    return resetPasswordForEmail(email)
  }, [])

  return {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    signup,
    logout,
    forgotPassword,
  }
}
