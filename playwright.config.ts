import {defineConfig} from '@playwright/test'
export default defineConfig({
  testDir:'./tests/e2e',workers:1,
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',url:'http://127.0.0.1:4175',reuseExistingServer:false},
  use:{baseURL:'http://127.0.0.1:4175',browserName:'chromium',
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}}:{})}
})
