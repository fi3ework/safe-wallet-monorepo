import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import MembersList from './index'

jest.mock('./MemberName', () => ({
  __esModule: true,
  default: ({ member }: { member: { name: string } }) => <div>{member.name}</div>,
}))

jest.mock('./RemoveMemberDialog', () => ({
  __esModule: true,
  default: () => null,
}))

jest.mock('./EditMemberDialog', () => ({
  __esModule: true,
  default: () => null,
}))

jest.mock('@/components/common/Track', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

jest.mock('@/features/spaces', () => ({
  useIsAdmin: () => true,
  isAdmin: (member: { role: string }) => member.role === 'ADMIN',
  isActiveAdmin: (member: { role: string; status: string }) => member.role === 'ADMIN' && member.status === 'ACTIVE',
  MemberStatus: {
    INVITED: 'INVITED',
    DECLINED: 'DECLINED',
  },
  useAdminCount: () => 2,
}))

describe('MembersList', () => {
  it('renders a dedicated email column', () => {
    render(
      <MembersList
        members={[
          {
            id: 1,
            role: 'MEMBER',
            status: 'ACTIVE',
            name: 'Alice',
            alias: null,
            invitedBy: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            user: {
              id: 11,
              status: 'ACTIVE',
              email: 'alice@example.com',
            },
          },
          {
            id: 2,
            role: 'ADMIN',
            status: 'INVITED',
            name: 'Bob',
            alias: null,
            invitedBy: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            user: {
              id: 12,
              status: 'PENDING',
              email: null,
            },
          },
        ]}
      />,
    )

    expect(screen.getByText('Email')).toBeInTheDocument()

    const emailCells = screen.getAllByTestId('table-cell-email')

    expect(within(emailCells[0]!).getByText('alice@example.com')).toBeInTheDocument()
    expect(within(emailCells[1]!).queryByText(/@/)).not.toBeInTheDocument()
  })
})
