import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { getDashboardFn } from '#/server/lockins'
import { LockInEngine } from '#/components/lockin/engine'

export const Route = createFileRoute('/app')({
  beforeLoad: async () => {
    try {
      return await getDashboardFn()
    } catch {
      throw redirect({ to: '/' })
    }
  },
  component: AppLayout,
})

function AppLayout() {
  const data = Route.useRouteContext()
  return (
    <>
      <LockInEngine settings={data.settings} upcoming={data.upcoming} />
      <Outlet />
    </>
  )
}
