import { defineConfig } from 'vite'
export default defineConfig({
    cacheDir: 'node_modules/.vite-zip-smoke',
    optimizeDeps: { entries: ['测试文件/zip-browser-smoke.html'] },
    server: { host: '127.0.0.1', port: 4191, strictPort: true }
})
