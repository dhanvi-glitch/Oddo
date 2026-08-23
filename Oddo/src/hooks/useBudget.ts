'use client'

// ============================================================
// useBudget Hook
// Owner: Dhruv (Itinerary + UI/UX + QA Developer)
// ============================================================

import useSWR from 'swr'
import type {
  ApiResponse,
  BudgetSummary,
  BudgetItem,
  CreateBudgetItemRequest,
  UpdateBudgetItemRequest,
} from '@/types'

const fetcher = async (url: string) => {
  const res = await fetch(url)
  const json: ApiResponse<BudgetSummary> = await res.json()
  if (!res.ok || json.error) {
    throw new Error(json.error || 'Failed to fetch budget summary')
  }
  return json.data
}

export function useBudget(tripId: string | undefined | null) {
  const url = tripId ? `/api/trips/${tripId}/budget` : null
  const { data, error, isLoading, mutate } = useSWR(url, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
  })

  /**
   * Add a standalone budget expense item
   */
  const addBudgetItem = async (itemData: CreateBudgetItemRequest): Promise<BudgetItem> => {
    if (!tripId) throw new Error('Trip ID is required')

    const res = await fetch(`/api/trips/${tripId}/budget`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(itemData),
    })

    const json: ApiResponse<BudgetItem> = await res.json()
    if (!res.ok || json.error || !json.data) {
      throw new Error(json.error || 'Failed to add budget item')
    }

    await mutate()
    return json.data
  }

  /**
   * Update an existing budget expense item
   */
  const updateBudgetItem = async (
    itemId: string,
    updates: UpdateBudgetItemRequest
  ): Promise<BudgetItem> => {
    if (!tripId) throw new Error('Trip ID is required')

    const res = await fetch(`/api/trips/${tripId}/budget/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })

    const json: ApiResponse<BudgetItem> = await res.json()
    if (!res.ok || json.error || !json.data) {
      throw new Error(json.error || 'Failed to update budget item')
    }

    await mutate()
    return json.data
  }

  /**
   * Delete a budget expense item
   */
  const deleteBudgetItem = async (itemId: string): Promise<void> => {
    if (!tripId) throw new Error('Trip ID is required')

    const res = await fetch(`/api/trips/${tripId}/budget/${itemId}`, {
      method: 'DELETE',
    })

    const json: ApiResponse<null> = await res.json()
    if (!res.ok || json.error) {
      throw new Error(json.error || 'Failed to delete budget item')
    }

    await mutate()
  }

  /**
   * Toggle paid status of a budget item
   */
  const togglePaidStatus = async (item: BudgetItem): Promise<void> => {
    if (!tripId) throw new Error('Trip ID is required')

    // Optimistically update local summary
    if (data) {
      const updatedItems = data.items.map((i) =>
        i.id === item.id ? { ...i, isPaid: !i.isPaid, paidAt: !i.isPaid ? new Date().toISOString() : null } : i
      )
      const totalPaid = updatedItems
        .filter((i) => i.isPaid)
        .reduce((sum, i) => sum + parseFloat(i.amount), 0)
        .toFixed(2)

      mutate({ ...data, items: updatedItems, totalPaid }, false)
    }

    try {
      const res = await fetch(`/api/trips/${tripId}/budget/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPaid: !item.isPaid, paidAt: !item.isPaid ? new Date().toISOString() : null }),
      })
      if (res.ok) {
        await mutate()
      }
    } catch {
      await mutate()
    }
  }

  return {
    summary: data ?? null,
    items: data?.items ?? [],
    isLoading,
    isError: !!error,
    error: error ? (error instanceof Error ? error.message : 'Error loading budget') : null,
    mutate,
    addBudgetItem,
    updateBudgetItem,
    deleteBudgetItem,
    togglePaidStatus,
  }
}
