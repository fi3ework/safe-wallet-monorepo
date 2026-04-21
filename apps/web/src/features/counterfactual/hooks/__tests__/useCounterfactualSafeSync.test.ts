import { renderHook, act } from '@testing-library/react'

// Capture calls to the user/space CF endpoints so we can assert re-sync behavior.
const userInitiate = jest.fn()
const spaceInitiate = jest.fn()
let userResponse: unknown = { safes: {} }
let spaceResponse: unknown = { safes: {} }

const makeThunk = (data: unknown) => ({
  unwrap: () => Promise.resolve(data),
  unsubscribe: jest.fn(),
})

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes', () => ({
  cgwApi: {
    endpoints: {
      counterfactualSafesGetV1: {
        initiate: (...args: unknown[]) => {
          userInitiate(...args)
          return makeThunk(userResponse)
        },
      },
    },
  },
}))

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/spaces', () => ({
  cgwApi: {
    endpoints: {
      spaceCounterfactualSafesGetV1: {
        initiate: (...args: unknown[]) => {
          spaceInitiate(...args)
          return makeThunk(spaceResponse)
        },
      },
    },
  },
}))

const dispatched: unknown[] = []
const dispatchFn = jest.fn((thunk: unknown) => {
  dispatched.push(thunk)
  if (typeof thunk === 'function') return thunk()
  return thunk
})

// Stub the shared store instance so getStoreInstance() doesn't throw.
jest.mock('@/store', () => ({
  useAppDispatch: () => dispatchFn,
  useAppSelector: jest.fn(),
  getStoreInstance: () => ({ getState: () => ({ undeployedSafes: {} }) }),
}))

jest.mock('@/store/authSlice', () => ({
  isAuthenticated: Symbol('isAuthenticated'),
  selectIsStoreHydrated: Symbol('selectIsStoreHydrated'),
  lastUsedSpace: Symbol('lastUsedSpace'),
  setCfSafeSynced: (payload: boolean) => ({ type: 'setCfSafeSynced', payload }),
}))

jest.mock('../../store/undeployedSafesSlice', () => ({
  addUndeployedSafe: (payload: unknown) => ({ type: 'addUndeployedSafe', payload }),
  selectUndeployedSafes: () => ({}),
}))

import { useAppSelector } from '@/store'
import useCounterfactualSafeSync from '../useCounterfactualSafeSync'
import { isAuthenticated, selectIsStoreHydrated, lastUsedSpace } from '@/store/authSlice'

const mockSelectors = (authenticated: boolean, hydrated: boolean, spaceId: string | null) => {
  ;(useAppSelector as jest.Mock).mockImplementation((selector: unknown) => {
    if (selector === isAuthenticated) return authenticated
    if (selector === selectIsStoreHydrated) return hydrated
    if (selector === lastUsedSpace) return spaceId
    return undefined
  })
}

const flush = () => act(async () => {})

describe('useCounterfactualSafeSync', () => {
  beforeEach(() => {
    userInitiate.mockClear()
    spaceInitiate.mockClear()
    dispatchFn.mockClear()
    dispatched.length = 0
    userResponse = { safes: {} }
    spaceResponse = { safes: {} }
    ;(useAppSelector as jest.Mock).mockReset()
  })

  it('does nothing until the store has hydrated', async () => {
    mockSelectors(true, false, null)
    renderHook(() => useCounterfactualSafeSync())
    await flush()

    expect(userInitiate).not.toHaveBeenCalled()
    expect(spaceInitiate).not.toHaveBeenCalled()
  })

  it('does nothing when user is not authenticated', async () => {
    mockSelectors(false, true, null)
    renderHook(() => useCounterfactualSafeSync())
    await flush()

    expect(userInitiate).not.toHaveBeenCalled()
    expect(spaceInitiate).not.toHaveBeenCalled()
  })

  it('fetches user CF safes once on mount when authenticated without a space', async () => {
    mockSelectors(true, true, null)
    renderHook(() => useCounterfactualSafeSync())
    await flush()

    expect(userInitiate).toHaveBeenCalledTimes(1)
    expect(spaceInitiate).not.toHaveBeenCalled()
  })

  it('fetches space CF safes when a space is active', async () => {
    mockSelectors(true, true, '42')
    renderHook(() => useCounterfactualSafeSync())
    await flush()

    expect(spaceInitiate).toHaveBeenCalledWith({ spaceId: 42 })
  })

  it('re-fetches when spaceId changes', async () => {
    mockSelectors(true, true, '1')
    const { rerender } = renderHook(() => useCounterfactualSafeSync())
    await flush()
    expect(spaceInitiate).toHaveBeenCalledWith({ spaceId: 1 })

    // Switch to another space — hook must re-run and fetch the new space's safes.
    mockSelectors(true, true, '2')
    rerender()
    await flush()

    expect(spaceInitiate).toHaveBeenCalledWith({ spaceId: 2 })
    expect(spaceInitiate).toHaveBeenCalledTimes(2)
  })

  it('does not re-fetch when the same spaceId is retained across rerenders', async () => {
    mockSelectors(true, true, '1')
    const { rerender } = renderHook(() => useCounterfactualSafeSync())
    await flush()

    mockSelectors(true, true, '1')
    rerender()
    await flush()

    expect(userInitiate).toHaveBeenCalledTimes(1)
    expect(spaceInitiate).toHaveBeenCalledTimes(1)
  })

  it('tags safes from user endpoint as isCreator=true and space-only safes as isCreator=false', async () => {
    const dtoBase = {
      factoryAddress: '0xF',
      masterCopy: '0xM',
      saltNonce: '0',
      safeVersion: '1.4.1',
      threshold: 1,
      owners: ['0xabc'],
      fallbackHandler: '0xFH',
      to: '0x0',
      data: '0x',
      paymentToken: null,
      payment: null,
      paymentReceiver: '0x0',
    }

    userResponse = { safes: { '1': [{ ...dtoBase, address: '0xMine' }] } }
    spaceResponse = {
      safes: {
        '1': [
          { ...dtoBase, address: '0xMine' }, // duplicate — should remain creator
          { ...dtoBase, address: '0xOther' }, // space-only — non-creator
        ],
      },
    }

    mockSelectors(true, true, '42')
    renderHook(() => useCounterfactualSafeSync())
    await flush()

    const addActions = dispatched.filter(
      (d): d is { type: string; payload: { address: string; isCreator: boolean } } =>
        typeof d === 'object' && d !== null && (d as { type?: string }).type === 'addUndeployedSafe',
    )
    const byAddress = new Map(addActions.map((a) => [a.payload.address, a.payload.isCreator]))

    expect(byAddress.get('0xMine')).toBe(true)
    expect(byAddress.get('0xOther')).toBe(false)
  })
})
