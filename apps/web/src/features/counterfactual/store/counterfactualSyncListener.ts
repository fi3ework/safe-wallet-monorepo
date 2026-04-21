import type { listenerMiddlewareInstance, RootState } from '@/store/index'
import { isAuthenticated } from '@/store/authSlice'
import { removeUndeployedSafe } from './undeployedSafesSlice'
import { cgwApi as counterfactualSafesApi } from '@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes'

export const counterfactualSyncListener = (listenerMiddleware: typeof listenerMiddlewareInstance) => {
  // Sync removeUndeployedSafe to backend
  listenerMiddleware.startListening({
    actionCreator: removeUndeployedSafe,
    effect: async (action, listenerApi) => {
      const state = listenerApi.getState() as RootState
      if (!isAuthenticated(state)) return

      const { chainId, address } = action.payload

      // Look up the entry in the *pre-action* state — by the time this effect
      // runs, the reducer has already removed it from current state. Backend
      // DELETE rejects non-creators with 40x, so skip the call for safes the
      // current user didn't create (e.g. ones synced from a space endpoint).
      // Read the raw slice directly (no memoized selector) to keep the check
      // dependency-free and easy to test.
      const originalState = listenerApi.getOriginalState() as RootState
      const removed = originalState.undeployedSafes?.[chainId]?.[address]
      // Treat undefined as `true` for backwards compatibility with entries
      // persisted before the isCreator flag existed.
      const wasCreator = removed?.isCreator !== false
      if (!wasCreator) return

      try {
        await listenerApi
          .dispatch(
            counterfactualSafesApi.endpoints.counterfactualSafesDeleteV1.initiate({
              deleteCounterfactualSafesDto: { safes: [{ chainId, address }] },
            }),
          )
          .unwrap()
      } catch (e) {
        console.error('[CF Sync] Failed to delete CF safe from backend', e)
      }
    },
  })
}
