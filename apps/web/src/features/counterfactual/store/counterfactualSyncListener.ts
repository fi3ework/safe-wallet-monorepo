import type { listenerMiddlewareInstance, RootState } from '@/store/index'
import { isAuthenticated } from '@/store/authSlice'
import { addUndeployedSafe, removeUndeployedSafe } from './undeployedSafesSlice'
import { toBackendDto } from '../services/counterfactualSafeMapper'
import { cgwApi as counterfactualSafesApi } from '@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes'
import { cgwApi as spacesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

export const counterfactualSyncListener = (listenerMiddleware: typeof listenerMiddlewareInstance) => {
  // Sync addUndeployedSafe to backend
  listenerMiddleware.startListening({
    actionCreator: addUndeployedSafe,
    effect: async (action, listenerApi) => {
      const state = listenerApi.getState() as RootState
      if (!isAuthenticated(state)) return

      const { chainId, address, safeProps } = action.payload
      const dto = toBackendDto(chainId, address, safeProps)
      if (!dto) return // PredictedSafeProps — can't sync to backend

      try {
        await listenerApi.dispatch(
          counterfactualSafesApi.endpoints.counterfactualSafesCreateV1.initiate({
            createCounterfactualSafesDto: { safes: [dto] },
          }),
        )
      } catch (e) {
        console.error('[CF Sync] Failed to save CF safe to backend', e)
      }

      // Add to current space if user has one
      const spaceId = state.auth.lastUsedSpace
      if (spaceId) {
        try {
          await listenerApi.dispatch(
            spacesApi.endpoints.spaceSafesCreateV1.initiate({
              spaceId: Number(spaceId),
              createSpaceSafesDto: { safes: [{ chainId, address }] },
            }),
          )
        } catch (e) {
          console.error('[CF Sync] Failed to add CF safe to space', e)
        }
      }
    },
  })

  // Sync removeUndeployedSafe to backend
  listenerMiddleware.startListening({
    actionCreator: removeUndeployedSafe,
    effect: async (action, listenerApi) => {
      const state = listenerApi.getState() as RootState
      if (!isAuthenticated(state)) return

      const { chainId, address } = action.payload

      try {
        await listenerApi.dispatch(
          counterfactualSafesApi.endpoints.counterfactualSafesDeleteV1.initiate({
            deleteCounterfactualSafesDto: { safes: [{ chainId, address }] },
          }),
        )
      } catch (e) {
        console.error('[CF Sync] Failed to delete CF safe from backend', e)
      }
    },
  })
}
