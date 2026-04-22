import type { ReactElement } from 'react'
import { SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { cn } from '@/utils/cn'
import { LogOut, User } from 'lucide-react'
import { useCurrentMemberProfile, MemberStatus } from '@/features/spaces'
import useLogout from '@/hooks/useLogout'
import { shortenAddress } from '@safe-global/utils/utils/formatters'
import InitialsAvatar from '../InitialsAvatar'
import css from './styles.module.css'

export interface SidebarProfileViewProps {
  displayName: string
  role: string
  showAvatar: boolean
  onSignOut: () => void
}

export const SidebarProfileView = ({
  displayName,
  role,
  showAvatar,
  onSignOut,
}: SidebarProfileViewProps): ReactElement => (
  <>
    <Separator />
    <SidebarFooter data-testid="sidebar-profile-section" className="py-1">
      <SidebarMenu>
        <SidebarMenuItem>
          <Popover>
            <PopoverTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className={cn(css.sidebarInteractive, css.footerHelp, css.sidebarNavItem, css.profileTrigger)}
                  data-testid="sidebar-profile-trigger"
                  aria-label="Profile menu"
                />
              }
            >
              {showAvatar ? (
                <Avatar size="sm" data-testid="sidebar-profile-avatar">
                  <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
              ) : (
                <span className={css.profileTriggerAvatar}>
                  <User className="size-4" aria-hidden="true" />
                </span>
              )}
              <span className={css.profileName} title={displayName}>
                {displayName}
              </span>
            </PopoverTrigger>

            <PopoverContent
              side="top"
              align="center"
              sideOffset={12}
              className={css.profilePopover}
              data-testid="sidebar-profile-popover"
            >
              <div className={css.profileHeader}>
                <InitialsAvatar name={displayName} size="medium" rounded />
                <span className={css.profileSignedIn}>Signed in</span>
              </div>

              <div className={css.profileInfo}>
                <span className={css.textSmall}>{displayName}</span>
                <span className={css.profileRole}>{role}</span>
              </div>

              <Separator />

              <button
                type="button"
                className={css.profileSignOut}
                onClick={onSignOut}
                data-testid="sidebar-profile-sign-out"
                aria-label="Sign out"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </PopoverContent>
          </Popover>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarFooter>
  </>
)

const ProfileSkeleton = () => (
  <>
    <Separator />
    <SidebarFooter data-testid="sidebar-profile-skeleton">
      <div className="flex items-center gap-3 px-3 py-2">
        <Skeleton className="size-5 rounded-full" />
        <Skeleton className="h-4 w-24 group-data-[collapsible=icon]:hidden" />
      </div>
    </SidebarFooter>
  </>
)

export const SidebarProfileSection = (): ReactElement | null => {
  const { membership, email, signerAddress, isLoading } = useCurrentMemberProfile()
  const { logout } = useLogout()

  if (isLoading && !membership) return <ProfileSkeleton />
  if (!membership || membership.status !== MemberStatus.ACTIVE) return null

  const memberName = membership.name?.trim() || 'User'
  const shortenedSignerAddress = signerAddress ? shortenAddress(signerAddress) : undefined
  const displayName = email || shortenedSignerAddress || memberName
  const showAvatar = Boolean(email || !shortenedSignerAddress)
  const role = membership.role.toLowerCase()

  return <SidebarProfileView displayName={displayName} role={role} showAvatar={showAvatar} onSignOut={logout} />
}
