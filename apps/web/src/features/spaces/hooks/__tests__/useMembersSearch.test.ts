import { renderHook } from '@testing-library/react'
import { useMembersSearch } from '../useMembersSearch'

describe('useMembersSearch', () => {
  const members = [
    {
      id: 1,
      role: 'ADMIN' as const,
      status: 'ACTIVE' as const,
      name: 'Alice',
      alias: null,
      invitedBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      user: {
        id: 11,
        status: 'ACTIVE' as const,
        email: 'alice@example.com',
      },
    },
    {
      id: 2,
      role: 'MEMBER' as const,
      status: 'INVITED' as const,
      name: 'Bob',
      alias: null,
      invitedBy: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      user: {
        id: 12,
        status: 'PENDING' as const,
        email: null,
      },
    },
  ]

  it('returns all members when the query is empty', () => {
    const { result } = renderHook(() => useMembersSearch(members, ''))

    expect(result.current).toEqual(members)
  })

  it('matches members by email', () => {
    const { result } = renderHook(() => useMembersSearch(members, 'alice@example.com'))

    expect(result.current).toEqual([members[0]])
  })

  it('matches members by partial email fragments', () => {
    const { result } = renderHook(() => useMembersSearch(members, 'example'))

    expect(result.current).toEqual([members[0]])
  })

  it('returns no members when the email query does not match', () => {
    const { result } = renderHook(() => useMembersSearch(members, 'charlie@example.com'))

    expect(result.current).toEqual([])
  })
})
