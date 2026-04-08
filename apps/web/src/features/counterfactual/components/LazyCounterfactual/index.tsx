import usePendingSafeNotifications from '../../hooks/usePendingSafeNotifications'
import usePendingSafeStatus from '../../hooks/usePendingSafeStatuses'
import useCounterfactualSafeSync from '../../hooks/useCounterfactualSafeSync'

const LazyCounterfactual = () => {
  usePendingSafeStatus()
  usePendingSafeNotifications()
  useCounterfactualSafeSync()

  return null
}

export default LazyCounterfactual
