import { useEffect, useRef } from 'react'
import { useAppDispatch, useAppSelector } from '@/store'
import type { RootState } from '@/store'
import { isAuthenticated, selectIsStoreHydrated } from '@/store/authSlice'
import { addUndeployedSafe, selectUndeployedSafes } from '../store/undeployedSafesSlice'
import { isReplayedSafeProps } from '../services/typeGuards'
import { toBackendDto, fromBackendDto } from '../services/counterfactualSafeMapper'
import { PayMethod } from '@safe-global/utils/features/counterfactual/types'
import {
  cgwApi as counterfactualSafesApi,
  type GetCounterfactualSafeItem,
  type GetCounterfactualSafesResponse,
} from '@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes'

/**
 * Syncs counterfactual safes between localStorage (Redux) and the backend on app load.
 *
 * Merge strategy:
 * - Remote exists, local missing → add to Redux (new device recovery)
 * - Local exists, remote missing → push to backend (legacy migration)
 * - Both exist → keep local entry (preserves ephemeral status)
 */
const useCounterfactualSafeSync = () => {
  const dispatch = useAppDispatch()
  const isUserAuthenticated = useAppSelector(isAuthenticated)
  const isHydrated = useAppSelector(selectIsStoreHydrated)
  const hasSynced = useRef(false)

  useEffect(() => {
    if (!isUserAuthenticated || !isHydrated || hasSynced.current) return

    const sync = async () => {
      try {
        // Fetch remote CF safes
        const result = await dispatch(counterfactualSafesApi.endpoints.counterfactualSafesGetV1.initiate(undefined))

        if (!('data' in result) || !result.data) return

        // Response shape: { safes: { [chainId]: GetCounterfactualSafeItem[] } }
        const response = result.data as GetCounterfactualSafesResponse
        const remoteSafesByChain = response.safes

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
              })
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

        // Local → remote: push safes that exist locally but not on backend
        for (const [chainId, safes] of Object.entries(localSafes)) {
          for (const [address, safe] of Object.entries(safes)) {
            const remoteExists = remoteSafesByChain[chainId]?.some(
              (r: GetCounterfactualSafeItem) => r.address === address,
            )
            if (!remoteExists && isReplayedSafeProps(safe.props)) {
              const dto = toBackendDto(chainId, address, safe.props)
              if (dto) {
                try {
                  await dispatch(
                    counterfactualSafesApi.endpoints.counterfactualSafesCreateV1.initiate({
                      createCounterfactualSafesDto: { safes: [dto] },
                    }),
                  )
                } catch {
                  // Fire-and-forget: will retry on next app load
                }
              }
            }
          }
        }

        // Mark as synced only after successful completion
        hasSynced.current = true
      } catch (e) {
        // hasSynced stays false — will retry on next render cycle
        console.error('[CF Sync] Failed to sync counterfactual safes', e)
      }
    }

    sync()
    // localSafes intentionally excluded — we read fresh state inside sync() to avoid
    // re-triggering on every Redux state change and duplicate backend pushes on remount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, isUserAuthenticated, isHydrated])
}

export default useCounterfactualSafeSync
