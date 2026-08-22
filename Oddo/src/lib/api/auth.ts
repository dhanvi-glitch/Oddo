// ============================================================
// Auth API Service (Local Client Mode)
// Owner: Yaksh
// ============================================================

import { apiClient } from './client'
import type { SignUpInput, SignInInput } from '@/lib/validation/user.schema'
import type { ApiResponse } from '@/types'

export async function signUpUser(input: SignUpInput) {
  return apiClient<{ user: any }>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function signInUser(input: SignInInput) {
  return apiClient<{ user: any }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function signOutUser() {
  return apiClient<void>('/api/auth/logout', {
    method: 'POST',
  })
}

export async function resetPasswordForEmail(email: string) {
  return apiClient<{ resetUrl: string }>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export async function getCurrentSession() {
  try {
    return await apiClient<{ user: any }>('/api/users/me', {
      method: 'GET',
    })
  } catch {
    return null
  }
}

export async function getCurrentUser() {
  try {
    return await apiClient<any>('/api/users/me', {
      method: 'GET',
    })
  } catch {
    return null
  }
}
