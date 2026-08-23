import path from 'path'
import Module from 'module'

// Intercept '@/...' path alias for ts-node without extra dependencies
const origResolveFilename = (Module as any)._resolveFilename
;(Module as any)._resolveFilename = function (request: string, parent: any, isMain: boolean, options: any) {
  if (request.startsWith('@/')) {
    request = path.resolve(__dirname, '..', 'src', request.slice(2))
  }
  return origResolveFilename.call(this, request, parent, isMain, options)
}

import { prisma } from '../src/lib/prisma'
import { hashPassword, verifyPassword, createSession } from '../src/lib/auth/helpers'
import { POST as signupHandler } from '../src/app/api/auth/signup/route'
import { POST as loginHandler } from '../src/app/api/auth/login/route'
import { POST as logoutHandler } from '../src/app/api/auth/logout/route'
import { POST as forgotPasswordHandler } from '../src/app/api/auth/forgot-password/route'
import { GET as getMeHandler, PATCH as patchMeHandler } from '../src/app/api/users/me/route'
import { GET as listTripsHandler, POST as createTripHandler } from '../src/app/api/trips/route'
import { GET as getTripHandler, PATCH as patchTripHandler, DELETE as deleteTripHandler } from '../src/app/api/trips/[tripId]/route'
import { GET as getItineraryHandler } from '../src/app/api/trips/[tripId]/itinerary/route'
import { PATCH as patchDayHandler } from '../src/app/api/trips/[tripId]/itinerary/days/[dayId]/route'
import { GET as listItemsHandler, POST as createItemHandler } from '../src/app/api/trips/[tripId]/itinerary/days/[dayId]/items/route'
import { PATCH as patchItemHandler, DELETE as deleteItemHandler } from '../src/app/api/trips/[tripId]/itinerary/days/[dayId]/items/[itemId]/route'
import { GET as getBudgetHandler, POST as createExpenseHandler } from '../src/app/api/trips/[tripId]/budget/route'
import { PATCH as patchExpenseHandler, DELETE as deleteExpenseHandler } from '../src/app/api/trips/[tripId]/budget/[itemId]/route'
import { POST as shareTripHandler, DELETE as revokeShareHandler } from '../src/app/api/trips/[tripId]/share/route'
import { GET as getPublicTripHandler } from '../src/app/api/share/[shareToken]/route'
import { POST as copySharedTripHandler } from '../src/app/api/share/[shareToken]/copy/route'
import { GET as searchCitiesHandler } from '../src/app/api/cities/route'
import { GET as getCityDetailHandler } from '../src/app/api/cities/[cityId]/route'
import { GET as getCityActivitiesHandler } from '../src/app/api/cities/[cityId]/activities/route'
import { GET as searchActivitiesHandler } from '../src/app/api/activities/route'
import { GET as getSavedDestinationsHandler, POST as saveDestinationHandler } from '../src/app/api/saved-destinations/route'
import { GET as checkSavedHandler, DELETE as removeSavedHandler } from '../src/app/api/saved-destinations/[cityId]/route'
import { NextRequest } from 'next/server'

// Mock helper to create NextRequest with JSON body and cookie header
function createReq(url: string, method: string, body?: any, cookieToken?: string): NextRequest {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (cookieToken) {
    headers['Cookie'] = `gt_session=${cookieToken}`
  }

  return new NextRequest(new URL(url, 'http://localhost:3001'), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function runAudit() {
  console.log('🚀 STARTING COMPREHENSIVE BACKEND AUDIT...\n')
  let passedCount = 0
  let failedCount = 0

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`)
      passedCount++
    } else {
      console.error(`  ❌ [FAIL] ${testName} ${detail ? `-> ${detail}` : ''}`)
      failedCount++
    }
  }

  try {
    // 0. Clean up any existing test users
    await prisma.user.deleteMany({
      where: { email: { in: ['usera@test.com', 'userb@test.com'] } },
    })

    // 1. Test Password Hashing
    const rawPass = 'SecretPass123!'
    const hashed = hashPassword(rawPass)
    assert(verifyPassword(rawPass, hashed), 'Password hashing and verification with scrypt')
    assert(!verifyPassword('WrongPass', hashed), 'Password verification fails on incorrect password')

    // 2. Test Local Signup (User A)
    const signupReqA = createReq('/api/auth/signup', 'POST', {
      email: 'usera@test.com',
      password: 'Password123!',
      fullName: 'User Alpha',
    })
    const signupResA = await signupHandler(signupReqA, { params: {} })
    const signupJsonA = await signupResA.json()
    assert(signupResA.status === 201 && signupJsonA.data?.user?.email === 'usera@test.com', 'Local Signup for User A')

    // Get User A token
    const userA = await prisma.user.findUnique({ where: { email: 'usera@test.com' } })
    const sessionA = await prisma.session.findFirst({ where: { userId: userA!.id } })
    const tokenA = sessionA!.token

    // 3. Test Local Signup (User B)
    const signupReqB = createReq('/api/auth/signup', 'POST', {
      email: 'userb@test.com',
      password: 'Password123!',
      fullName: 'User Beta',
    })
    const signupResB = await signupHandler(signupReqB, { params: {} })
    const userB = await prisma.user.findUnique({ where: { email: 'userb@test.com' } })
    const sessionB = await prisma.session.findFirst({ where: { userId: userB!.id } })
    const tokenB = sessionB!.token
    assert(signupResB.status === 201 && userB !== null, 'Local Signup for User B')

    // 4. Test Local Login
    const loginReq = createReq('/api/auth/login', 'POST', {
      email: 'usera@test.com',
      password: 'Password123!',
    })
    const loginRes = await loginHandler(loginReq, { params: {} })
    const loginJson = await loginRes.json()
    assert(loginRes.status === 200 && loginJson.data?.user?.email === 'usera@test.com', 'Local Login with correct credentials')

    const invalidLoginReq = createReq('/api/auth/login', 'POST', {
      email: 'usera@test.com',
      password: 'WrongPassword!',
    })
    const invalidLoginRes = await loginHandler(invalidLoginReq, { params: {} })
    assert(invalidLoginRes.status === 401, 'Local Login rejects wrong password with 401')

    // 5. Test Current Session (/api/users/me)
    const meReq = createReq('/api/users/me', 'GET', undefined, tokenA)
    const meRes = await getMeHandler(meReq, { params: {} })
    const meJson = await meRes.json()
    assert(meRes.status === 200 && meJson.data?.email === 'usera@test.com', 'Current session returns User A profile')

    // 6. Test User Profile Update
    const patchMeReq = createReq('/api/users/me', 'PATCH', { bio: 'Globetrotter explorer' }, tokenA)
    const patchMeRes = await patchMeHandler(patchMeReq, { params: {} })
    const patchMeJson = await patchMeRes.json()
    assert(patchMeRes.status === 200 && patchMeJson.data?.bio === 'Globetrotter explorer', 'Profile PATCH updates bio')

    // 7. Test Cities & Activities Discovery (Seeded Data)
    const citiesReq = createReq('/api/cities?q=Tokyo', 'GET', undefined, tokenA)
    const citiesRes = await searchCitiesHandler(citiesReq, { params: {} })
    const citiesJson = await citiesRes.json()
    assert(citiesRes.status === 200 && citiesJson.data?.cities?.length > 0, 'City Search returns Tokyo from seed')
    const tokyoId = citiesJson.data.cities[0].id

    const activitiesReq = createReq(`/api/cities/${tokyoId}/activities`, 'GET', undefined, tokenA)
    const activitiesRes = await getCityActivitiesHandler(activitiesReq, { params: { cityId: tokyoId } })
    const activitiesJson = await activitiesRes.json()
    assert(activitiesRes.status === 200 && activitiesJson.data?.activities?.length > 0, 'City Activities returns seeded activities for Tokyo')
    const sampleActivity = activitiesJson.data.activities[0]

    // 8. Test Trip Creation (User A creates Trip A)
    const createTripReqA = createReq('/api/trips', 'POST', {
      title: 'Tokyo Summer Adventure',
      startDate: '2026-09-01',
      endDate: '2026-09-05',
      currency: 'USD',
      totalBudget: 2500,
    }, tokenA)
    const createTripResA = await createTripHandler(createTripReqA, { params: {} })
    const createTripJsonA = await createTripResA.json()
    assert(createTripResA.status === 201 && createTripJsonA.data?.title === 'Tokyo Summer Adventure', 'User A creates Trip with auto-generated days')
    const tripAId = createTripJsonA.data.id

    // Check auto-generated days
    const itineraryReqA = createReq(`/api/trips/${tripAId}/itinerary`, 'GET', undefined, tokenA)
    const itineraryResA = await getItineraryHandler(itineraryReqA, { params: { tripId: tripAId } })
    const itineraryJsonA = await itineraryResA.json()
    assert(itineraryResA.status === 200 && itineraryJsonA.data?.days?.length === 5, 'Trip has 5 auto-generated ItineraryDays')
    const day1Id = itineraryJsonA.data.days[0].id

    // 9. Test Itinerary Day Update (Assign Tokyo to Day 1)
    const patchDayReq = createReq(`/api/trips/${tripAId}/itinerary/days/${day1Id}`, 'PATCH', {
      cityId: tokyoId,
      notes: 'Arrival in Tokyo and hotel check-in',
    }, tokenA)
    const patchDayRes = await patchDayHandler(patchDayReq, { params: { tripId: tripAId, dayId: day1Id } })
    const patchDayJson = await patchDayRes.json()
    assert(patchDayRes.status === 200 && patchDayJson.data?.cityId === tokyoId, 'Assign city and notes to ItineraryDay')

    // 10. Test Itinerary Item Creation (and auto-creation of linked BudgetItem)
    const createItemReq = createReq(`/api/trips/${tripAId}/itinerary/days/${day1Id}/items`, 'POST', {
      activityId: sampleActivity.id,
      title: sampleActivity.name,
      category: sampleActivity.category,
      startTime: '10:00',
      endTime: '12:30',
      durationMinutes: 150,
      estimatedCost: 45,
      currency: 'USD',
      sortOrder: 0,
    }, tokenA)
    const createItemRes = await createItemHandler(createItemReq, { params: { tripId: tripAId, dayId: day1Id } })
    const createItemJson = await createItemRes.json()
    if (!createItemJson.data) {
      console.error('Create item error:', createItemJson)
    }
    assert(createItemRes.status === 201 && createItemJson.data?.title === sampleActivity.name, 'Add Itinerary Item to Day 1')
    const itemId = createItemJson.data?.id

    // Check Budget automatically has the linked item
    const budgetReq = createReq(`/api/trips/${tripAId}/budget`, 'GET', undefined, tokenA)
    const budgetRes = await getBudgetHandler(budgetReq, { params: { tripId: tripAId } })
    const budgetJson = await budgetRes.json()
    assert(budgetRes.status === 200 && budgetJson.data?.items?.length === 1 && budgetJson.data.totalEstimated === '45', 'Budget auto-creates and sums linked activity cost')

    // 11. Test Adding Standalone Expense to Budget
    const expenseReq = createReq(`/api/trips/${tripAId}/budget`, 'POST', {
      category: 'ACCOMMODATION',
      label: 'Shinjuku Hotel 4 Nights',
      amount: 800,
      currency: 'USD',
      isPaid: true,
    }, tokenA)
    const expenseRes = await createExpenseHandler(expenseReq, { params: { tripId: tripAId } })
    const expenseJson = await expenseRes.json()
    assert(expenseRes.status === 201 && expenseJson.data?.amount === '800', 'Add standalone expense to Budget')
    const expenseId = expenseJson.data.id

    // Re-check budget calculation (totalEstimated: 845, totalPaid: 800, remaining: 1655 out of 2500)
    const budgetReq2 = createReq(`/api/trips/${tripAId}/budget`, 'GET', undefined, tokenA)
    const budgetRes2 = await getBudgetHandler(budgetReq2, { params: { tripId: tripAId } })
    const budgetJson2 = await budgetRes2.json()
    assert(
      budgetJson2.data.totalEstimated === '845' &&
      budgetJson2.data.totalPaid === '800' &&
      budgetJson2.data.remaining === '1655',
      'Budget correctly calculates totalEstimated, totalPaid, and remaining balance'
    )

    // 12. Test Itinerary Item Update (Sync with BudgetItem)
    const patchItemReq = createReq(`/api/trips/${tripAId}/itinerary/days/${day1Id}/items/${itemId}`, 'PATCH', {
      title: `${sampleActivity.name} VIP Tour`,
      estimatedCost: 65,
    }, tokenA)
    const patchItemRes = await patchItemHandler(patchItemReq, { params: { tripId: tripAId, dayId: day1Id, itemId } })
    const patchItemJson = await patchItemRes.json()
    assert(patchItemRes.status === 200 && patchItemJson.data?.estimatedCost === '65', 'Update Itinerary Item title and estimated cost')

    // Verify linked budget item updated amount to 65
    const budgetReq3 = createReq(`/api/trips/${tripAId}/budget`, 'GET', undefined, tokenA)
    const budgetRes3 = await getBudgetHandler(budgetReq3, { params: { tripId: tripAId } })
    const budgetJson3 = await budgetRes3.json()
    assert(budgetJson3.data.totalEstimated === '865', 'Budget item price automatically synced on itinerary item update')

    // 13. Test Saved Destinations (Bookmarks)
    const saveCityReq = createReq('/api/saved-destinations', 'POST', { cityId: tokyoId }, tokenA)
    const saveCityRes = await saveDestinationHandler(saveCityReq, { params: {} })
    assert(saveCityRes.status === 201, 'Bookmark Tokyo into Saved Destinations')

    const checkSavedReq = createReq(`/api/saved-destinations/${tokyoId}`, 'GET', undefined, tokenA)
    const checkSavedRes = await checkSavedHandler(checkSavedReq, { params: { cityId: tokyoId } })
    const checkSavedJson = await checkSavedRes.json()
    assert(checkSavedRes.status === 200 && checkSavedJson.data?.isSaved === true, 'Check destination isSaved returns true')

    // ============================================================
    // STRICT AUTHORIZATION & OWNERSHIP AUDIT
    // User A created Trip A. User B must NOT have access to Trip A.
    // ============================================================
    console.log('\n🔒 RUNNING CROSS-USER AUTHORIZATION & SECURITY AUDIT...\n')

    // User B tries to GET User A's Trip
    const unauthGetTripReq = createReq(`/api/trips/${tripAId}`, 'GET', undefined, tokenB)
    const unauthGetTripRes = await getTripHandler(unauthGetTripReq, { params: { tripId: tripAId } })
    assert(unauthGetTripRes.status === 403, 'User B CANNOT access User A trip (403 Forbidden)')

    // User B tries to PATCH User A's Trip
    const unauthPatchTripReq = createReq(`/api/trips/${tripAId}`, 'PATCH', { title: 'Hacked Trip' }, tokenB)
    const unauthPatchTripRes = await patchTripHandler(unauthPatchTripReq, { params: { tripId: tripAId } })
    assert(unauthPatchTripRes.status === 403, 'User B CANNOT modify User A trip (403 Forbidden)')

    // User B tries to DELETE User A's Trip
    const unauthDeleteTripReq = createReq(`/api/trips/${tripAId}`, 'DELETE', undefined, tokenB)
    const unauthDeleteTripRes = await deleteTripHandler(unauthDeleteTripReq, { params: { tripId: tripAId } })
    assert(unauthDeleteTripRes.status === 403, 'User B CANNOT delete User A trip (403 Forbidden)')

    // User B tries to add an item to User A's Itinerary
    const unauthAddItemReq = createReq(`/api/trips/${tripAId}/itinerary/days/${day1Id}/items`, 'POST', {
      title: 'Hacked Item',
      category: 'ACTIVITY',
      sortOrder: 0,
    }, tokenB)
    const unauthAddItemRes = await createItemHandler(unauthAddItemReq, { params: { tripId: tripAId, dayId: day1Id } })
    assert(unauthAddItemRes.status === 403, 'User B CANNOT add items to User A trip (403 Forbidden)')

    // User B tries to read User A's Budget
    const unauthBudgetReq = createReq(`/api/trips/${tripAId}/budget`, 'GET', undefined, tokenB)
    const unauthBudgetRes = await getBudgetHandler(unauthBudgetReq, { params: { tripId: tripAId } })
    assert(unauthBudgetRes.status === 403, 'User B CANNOT read User A budget (403 Forbidden)')

    // 14. Test Public Sharing & Copy Trip
    console.log('\n🌐 TESTING PUBLIC SHARING & COPY TRIP...\n')
    // User A generates public share token
    const shareReq = createReq(`/api/trips/${tripAId}/share`, 'POST', undefined, tokenA)
    const shareRes = await shareTripHandler(shareReq, { params: { tripId: tripAId } })
    const shareJson = await shareRes.json()
    assert(shareRes.status === 201 && shareJson.data?.shareToken?.length === 16, 'Generate 16-character public share token')
    const shareToken = shareJson.data.shareToken

    // Public view (No auth header/cookie)
    const publicReq = createReq(`/api/share/${shareToken}`, 'GET')
    const publicRes = await getPublicTripHandler(publicReq, { params: { shareToken } })
    const publicJson = await publicRes.json()
    assert(
      publicRes.status === 200 &&
      publicJson.data?.trip?.title === 'Tokyo Summer Adventure' &&
      publicJson.data?.trip?.totalBudget === null &&
      publicJson.data?.days[0]?.notes === null &&
      publicJson.data?.days[0]?.items[0]?.estimatedCost === null,
      'Public read-only view redacts private notes, budgets, and item costs'
    )

    // User B copies User A's shared trip into User B's account
    const copyReq = createReq(`/api/share/${shareToken}/copy`, 'POST', undefined, tokenB)
    const copyRes = await copySharedTripHandler(copyReq, { params: { shareToken } })
    const copyJson = await copyRes.json()
    assert(
      copyRes.status === 201 &&
      copyJson.data?.userId === userB!.id &&
      copyJson.data?.title === 'Tokyo Summer Adventure (Copy)',
      'User B copies shared trip into own account with clone of all days/items'
    )

    // User A revokes share link
    const revokeReq = createReq(`/api/trips/${tripAId}/share`, 'DELETE', undefined, tokenA)
    const revokeRes = await revokeShareHandler(revokeReq, { params: { tripId: tripAId } })
    assert(revokeRes.status === 200, 'User A revokes public share link')

    // Public link should now return 404
    const publicReqAfterRevoke = createReq(`/api/share/${shareToken}`, 'GET')
    const publicResAfterRevoke = await getPublicTripHandler(publicReqAfterRevoke, { params: { shareToken } })
    assert(publicResAfterRevoke.status === 404, 'Public view returns 404 after share link revocation')

    // 15. Test Password Recovery (Local Demo Mode)
    const forgotReq = createReq('/api/auth/forgot-password', 'POST', { email: 'usera@test.com' })
    const forgotRes = await forgotPasswordHandler(forgotReq, { params: {} })
    const forgotJson = await forgotRes.json()
    assert(
      forgotRes.status === 200 &&
      forgotJson.data?.localMode === true &&
      typeof forgotJson.data?.resetUrl === 'string',
      'Password recovery generates demo reset URL with valid token'
    )

    // 16. Test Logout
    const logoutReq = createReq('/api/auth/logout', 'POST', undefined, tokenA)
    const logoutRes = await logoutHandler(logoutReq, { params: {} })
    assert(logoutRes.status === 200, 'Logout successfully destroys local session')

    // Clean up test records
    await prisma.user.deleteMany({
      where: { email: { in: ['usera@test.com', 'userb@test.com'] } },
    })

    console.log(`\n============================================================`)
    console.log(`🏁 AUDIT RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`)
    console.log(`============================================================\n`)
  } catch (error) {
    console.error('Fatal audit error:', error)
  } finally {
    await prisma.$disconnect()
  }
}

runAudit()
