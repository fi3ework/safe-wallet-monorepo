import { createListenerMiddleware } from '@reduxjs/toolkit'
import type { RootState } from '@/store/index'
import { removeUndeployedSafe } from '../undeployedSafesSlice'
import { counterfactualSyncListener } from '../counterfactualSyncListener'
import { cgwApi as counterfactualSafesApi } from '@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes'

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes', () => ({
  cgwApi: {
    endpoints: {
      counterfactualSafesDeleteV1: {
        initiate: jest.fn(() => ({ type: 'mock-delete-action' })),
      },
    },
  },
}))

describe('counterfactualSyncListener', () => {
  const listenerMiddlewareInstance = createListenerMiddleware<RootState>()

  beforeEach(() => {
    listenerMiddlewareInstance.clearListeners()
    counterfactualSyncListener(listenerMiddlewareInstance)

    jest.clearAllMocks()
  })

  it('should dispatch the delete API call when user is authenticated', () => {
    const state = {
      auth: {
        sessionExpiresAt: Date.now() + 60_000, // expires in the future
      },
    } as RootState

    const listenerApi = {
      getState: jest.fn(() => state),
      dispatch: jest.fn(),
    }

    const action = removeUndeployedSafe({ chainId: '1', address: '0x123' })

    listenerMiddlewareInstance.middleware(listenerApi)(jest.fn())(action)

    expect(counterfactualSafesApi.endpoints.counterfactualSafesDeleteV1.initiate).toHaveBeenCalledWith({
      deleteCounterfactualSafesDto: { safes: [{ chainId: '1', address: '0x123' }] },
    })

    expect(listenerApi.dispatch).toHaveBeenCalledWith({ type: 'mock-delete-action' })
  })

  it('should NOT dispatch the delete API call when user is not authenticated', () => {
    const state = {
      auth: {
        sessionExpiresAt: null,
      },
    } as RootState

    const listenerApi = {
      getState: jest.fn(() => state),
      dispatch: jest.fn(),
    }

    const action = removeUndeployedSafe({ chainId: '1', address: '0x123' })

    listenerMiddlewareInstance.middleware(listenerApi)(jest.fn())(action)

    expect(counterfactualSafesApi.endpoints.counterfactualSafesDeleteV1.initiate).not.toHaveBeenCalled()
    expect(listenerApi.dispatch).not.toHaveBeenCalled()
  })
})
