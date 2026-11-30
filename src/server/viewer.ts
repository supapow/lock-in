import { createServerFn } from '@tanstack/react-start'
import { getViewer } from './auth.ts'

export const getViewerFn = createServerFn({ method: 'GET' }).handler(async () => {
  return getViewer()
})
