import { defineConfig } from '@playwright/test';

// En local : le Google Chrome installé (PW_CHANNEL=chrome) ; en CI : le Chromium de Playwright.
const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: 'tests/smoke',
  timeout: 120_000,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1280, height: 720 },
    ...(channel ? { channel } : {}),
    launchOptions: {
      args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
