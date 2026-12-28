import { defineConfig } from 'vitest/config'

/** Tests of what the app works out. They never touch the real data: the server test gets a folder of its own. */
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], env: { TZ: 'UTC', LANG: 'en_US.UTF-8' } },
})
