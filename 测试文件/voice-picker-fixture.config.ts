import vue from '@vitejs/plugin-vue'
import path from 'path'
import { defineConfig } from 'vite'

const received = new Map<string, number[]>()

export default defineConfig({
    server: { host: '127.0.0.1', port: 32167, strictPort: true },
    optimizeDeps: { entries: ['测试文件/voice-picker-fixture.html'] },
    resolve: { alias: { '/@': path.resolve(process.cwd(), 'src') } },
    define: { 'import.meta.env.VITE_API_URL': '""', __APP_BUILD_ID__: '"voice-picker-fixture"' },
    plugins: [vue(), {
        name: 'voice-pagination-fixture',
        configureServer(server) {
            server.middlewares.use('/__fixture/stats', (_request, response) => {
                response.setHeader('Content-Type', 'application/json')
                response.end(JSON.stringify(Object.fromEntries(received)))
            })
            server.middlewares.use('/api/material/voice/paginate/', (request, response) => {
                const scope = new URL(request.headers.referer || 'http://127.0.0.1').searchParams.get('case') || 'recover'
                let content = ''
                request.on('data', chunk => content += String(chunk))
                request.on('end', () => {
                    const page = Number(JSON.parse(content).page)
                    const history = received.get(scope) || []
                    history.push(page)
                    received.set(scope, history)
                    response.setHeader('Content-Type', 'application/json')
                    const invalid = page !== 1 || (scope === 'fallback-fails' && history.length > 1)
                    response.statusCode = invalid ? 404 : 200
                    response.end(JSON.stringify(invalid ? {
                        detail: scope === 'ordinary-404' ? 'Not found.' : '无效页面。'
                    } : {
                        code: 200,
                        data: { data: [{ id: 123, voiceName: '回归测试声音', voiceUrl: '' }], total: history.length === 1 ? 40 : 1 }
                    }))
                })
            })
        },
    }],
})
