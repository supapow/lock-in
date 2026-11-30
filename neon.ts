import { defineConfig } from '@neon/config/v1'

/**
 * Neon branch policy. Provision production with:
 *   neon link --project-id <id>
 *   neon deploy
 *
 * Clerk is the identity provider, so Neon Auth is intentionally off.
 * Non-default branches expire after 7 days; production never does.
 */
export default defineConfig({
  auth: false,
  branch: (branch) => {
    if (branch.isDefault) return {}
    if (!branch.exists) return { ttl: '7d' }
    return {}
  },
})
