import { useEffect, useRef } from 'react'
import { useAppDispatch, useAppSelector } from '@/store'
import type { RootState } from '@/store'
import { isAuthenticated, selectIsStoreHydrated, lastUsedSpace, setCfSafeSynced } from '@/store/authSlice'
import { addUndeployedSafe, selectUndeployedSafes } from '../store/undeployedSafesSlice'
import { fromBackendDto } from '../services/counterfactualSafeMapper'
import { PayMethod } from '@safe-global/utils/features/counterfactual/types'
import {
  cgwApi as counterfactualSafesApi,
  type GetCounterfactualSafesResponse,
} from '@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes'
import { cgwApi as spacesApi } from '@safe-global/store/gateway/AUTO_GENERATED/spaces'

/**
 * Syncs counterfactual safes from the backend into Redux on app load.
 * Backend is the source of truth. Fetches from both the user endpoint
 * and the space endpoint (if user has an active space) to ensure
 * all space members can see counterfactual safes.
 */
const useCounterfactualSafeSync = () => {
  const dispatch = useAppDispatch()
  const isUserAuthenticated = useAppSelector(isAuthenticated)
  const isHydrated = useAppSelector(selectIsStoreHydrated)
  const spaceId = useAppSelector(lastUsedSpace)
  const hasSynced = useRef(false)

  useEffect(() => {
    if (!isUserAuthenticated || !isHydrated || hasSynced.current) return

    const sync = async () => {
      try {
        // Fetch CF safes from user endpoint and space endpoint in parallel
        const userResult = await dispatch(counterfactualSafesApi.endpoints.counterfactualSafesGetV1.initiate(undefined))

        const spaceResult = spaceId
          ? await dispatch(spacesApi.endpoints.spaceCounterfactualSafesGetV1.initiate({ spaceId: Number(spaceId) }))
          : null

        // Collect all remote safes by chain, merging user and space results
        const remoteSafesByChain: Record<string, Array<{ address: string; [key: string]: unknown }>> = {}

        const mergeResponse = (response: GetCounterfactualSafesResponse | undefined) => {
          if (!response?.safes) return
          for (const [chainId, safes] of Object.entries(response.safes)) {
            if (!remoteSafesByChain[chainId]) remoteSafesByChain[chainId] = []
            for (const safe of safes) {
              // Deduplicate by address
              if (!remoteSafesByChain[chainId].some((s) => s.address === safe.address)) {
                remoteSafesByChain[chainId].push(safe)
              }
            }
          }
        }

        if ('data' in userResult && userResult.data) {
          mergeResponse(userResult.data as GetCounterfactualSafesResponse)
        }
        if (spaceResult && 'data' in spaceResult && spaceResult.data) {
          mergeResponse(spaceResult.data as GetCounterfactualSafesResponse)
        }

        // Read local state at sync time (not from closure) to avoid stale references
        const currentState = dispatch((_: unknown, getState: () => RootState) => getState()) as unknown as RootState
        const localSafes = selectUndeployedSafes(currentState)

        // Remote → local: add safes that exist on backend but not locally
        for (const [chainId, remoteSafes] of Object.entries(remoteSafesByChain)) {
          for (const remoteSafe of remoteSafes) {
            const localExists = localSafes[chainId]?.[remoteSafe.address]
            if (!localExists) {
              const { props } = fromBackendDto({
                ...remoteSafe,
                chainId,
              } as Parameters<typeof fromBackendDto>[0])
              dispatch(
                addUndeployedSafe({
                  chainId,
                  address: remoteSafe.address,
                  type: PayMethod.PayLater,
                  safeProps: props,
                }),
              )
            }
          }
        }

        // Mark as synced only after successful completion
        hasSynced.current = true
        dispatch(setCfSafeSynced(true))
      } catch (e) {
        // hasSynced stays false — will retry on next render cycle
        console.error('[CF Sync] Failed to sync counterfactual safes', e)
        // Still mark as synced to unblock consumers — they'll use whatever is in Redux
        dispatch(setCfSafeSynced(true))
      }
    }

    sync()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, isUserAuthenticated, isHydrated, spaceId])
}

export default useCounterfactualSafeSync
