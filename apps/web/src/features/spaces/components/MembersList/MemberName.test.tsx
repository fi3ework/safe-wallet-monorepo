import { render, screen } from '@testing-library/react'
import type { ElementType, ReactNode } from 'react'
import MemberName from './MemberName'

const mockUseUsersGetWithWalletsV1Query = jest.fn()

jest.mock('../InitialsAvatar', () => ({
  __esModule: true,
  default: ({ name }: { name: string }) => <div data-testid="initials-avatar">{name}</div>,
}))

jest.mock('@/store', () => ({
  useAppSelector: () => true,
}))

jest.mock('@/store/authSlice', () => ({
  isAuthenticated: 'isAuthenticated',
}))

jest.mock('@safe-global/store/gateway/AUTO_GENERATED/users', () => ({
  useUsersGetWithWalletsV1Query: (...args: unknown[]) => mockUseUsersGetWithWalletsV1Query(...args),
}))

jest.mock('@mui/material', () => {
  const actual = jest.requireActual('@mui/material')

  return {
    ...actual,
    Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Typography: ({ children, component: Component = 'span' }: { children: ReactNode; component?: ElementType }) => (
      <Component>{children}</Component>
    ),
  }
})

describe('MemberName', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseUsersGetWithWalletsV1Query.mockReturnValue({ currentData: { id: 1 } })
  })

  it('renders the member name when email is present', () => {
    render(
      <MemberName
        member={{
          id: 1,
          role: 'MEMBER',
          status: 'ACTIVE',
          name: 'Alice',
          alias: null,
          invitedBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          user: {
            id: 2,
            status: 'ACTIVE',
            email: 'alice@example.com',
          },
        }}
      />,
    )

    expect(screen.getAllByText('Alice').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('alice@example.com')).not.toBeInTheDocument()
  })

  it('renders the current-user label without requiring an email', () => {
    render(
      <MemberName
        member={{
          id: 1,
          role: 'ADMIN',
          status: 'ACTIVE',
          name: 'Bob',
          alias: null,
          invitedBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          user: {
            id: 1,
            status: 'ACTIVE',
            email: null,
          },
        }}
      />,
    )

    expect(screen.getAllByText('Bob').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('You')).toBeInTheDocument()
  })

  it('does not render email inside the name cell', () => {
    render(
      <MemberName
        member={{
          id: 1,
          role: 'MEMBER',
          status: 'ACTIVE',
          name: 'Carol',
          alias: null,
          invitedBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          user: {
            id: 2,
            status: 'ACTIVE',
            email: 'carol@example.com',
          },
        }}
      />,
    )

    expect(screen.getAllByText('Carol').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('carol@example.com')).not.toBeInTheDocument()
  })

  it('renders the current-user label even when email exists', () => {
    render(
      <MemberName
        member={{
          id: 1,
          role: 'MEMBER',
          status: 'ACTIVE',
          name: 'Dana',
          alias: null,
          invitedBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          user: {
            id: 1,
            status: 'ACTIVE',
            email: 'dana@example.com',
          },
        }}
      />,
    )

    expect(screen.getAllByText('Dana').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('You')).toBeInTheDocument()
    expect(screen.queryByText('dana@example.com')).not.toBeInTheDocument()
  })
})
