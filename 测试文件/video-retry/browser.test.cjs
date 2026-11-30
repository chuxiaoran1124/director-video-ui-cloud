// Run from the frontend root: node ./测试文件/video-retry/browser.test.cjs
const assert = require('node:assert/strict')
const os = require('node:os')
const path = require('node:path')
const { createServer } = require('vite')
const vue = require('@vitejs/plugin-vue')
const { chromium } = require('playwright')

const root = path.resolve(__dirname, '../..')
const single = '/api/material/video/task/retry/11/'
const batch = id => `/api/material/video-batch/child/${id}/retry/`
const other = '/api/material/fast-task/retry/12/'
const vendorText = 'PRIVATE_VENDOR_MESSAGE'
const fallback = '未能确认重试结果，请刷新列表查看任务状态'
const err = (status, code, retryReason) => ({ status, json: { code, message: vendorText, data: { retryReason } } })
const ok = data => ({ status: 200, json: { code: 200, data } })

async function main() {
    // Match the release build's Vue/Element Plus behavior, not dev-mode slot diagnostics.
    process.env.NODE_ENV = 'production'
    const server = await createServer({
        configFile: false, root, mode: 'production', plugins: [vue()],
        define: { 'import.meta.env.VITE_API_URL': JSON.stringify(''), __APP_BUILD_ID__: JSON.stringify('fixture') },
        resolve: { alias: { '/@': path.join(root, 'src') } },
        cacheDir: path.join(os.tmpdir(), 'director-video-retry-fixture-vite'),
        optimizeDeps: { entries: ['测试文件/video-retry/fixture.html'] },
        server: { host: '127.0.0.1', port: 0 }
    })
    let browser, page
    const errors = [], unexpected = [], external = []
    const counts = new Map(), replies = new Map(), accepted = new Set()
    try {
        await server.listen()
        const origin = `http://127.0.0.1:${server.httpServer.address().port}`
        browser = await chromium.launch({ headless: true, channel: process.env.VIDEO_RETRY_BROWSER || 'msedge' })
        page = await browser.newPage({ viewport: { width: 1500, height: 900 } })
        page.setDefaultTimeout(10000)
        const count = endpoint => counts.get(endpoint) || 0
        const plan = { id: 21, planName: '模拟批次', status: 'partial_failed' }
        const planDetail = () => ({ ...plan,
            children: [201, 202].map(id => ({
                id, videoName: `批量子任务${id}`, status: accepted.has(batch(id)) ? 'waiting' : 'failed'
            })) })
        page.on('pageerror', error => errors.push(error.stack || error.message))
        await page.route('**/*', async route => {
            const url = new URL(route.request().url())
            if (url.origin !== origin) { external.push(url.origin); return route.abort() }
            if (!url.pathname.startsWith('/api/')) return route.continue()
            const endpoint = url.pathname
            counts.set(endpoint, count(endpoint) + 1)
            let reply
            if ([single, batch(201), batch(202), other].includes(endpoint)) {
                if (route.request().method() !== 'POST' || !replies.get(endpoint)?.length) unexpected.push(endpoint)
                reply = await replies.get(endpoint)?.shift() || err(500, 500)
                if (reply.json.code === 200) accepted.add(endpoint)
            } else if (endpoint === '/api/material/video/task/paginate/post/') {
                reply = ok({ total: 2, data: [11, 12].map(id => ({
                    id, title: `单条任务${id}`, taskStatus: id === 11 && accepted.has(single) ? '0' : '-1'
                })) })
            } else if (endpoint === '/api/material/video-batch/paginate/') reply = ok({ total: 1, data: [plan] })
            else if (endpoint === '/api/material/video-batch/21/') reply = ok(planDetail())
            else if (endpoint.startsWith('/api/material/corner-mark/')) reply = ok([])
            else if (endpoint === '/api/user/refresh-token/') {
                reply = ok({ accessToken: 'fixture-only-refreshed-token', refreshToken: '' })
            } else reply = ok({ total: 0, data: [] })
            return route.fulfill(reply)
        })
        const fixture = `${origin}/测试文件/video-retry/fixture.html`
        const rowButton = (row, name) => page.getByRole('row').filter({ hasText: row }).getByRole('button', { name, exact: true })
        const notifications = page.locator('.el-message, .el-notification')
        async function toast(text, global = false) {
            const expected = page.locator(global ? '.el-notification' : '.el-message').getByText(text, { exact: true })
            await expected.waitFor()
            assert.equal(await notifications.count(), 1, (await notifications.allTextContents()).join(' / '))
            if (text !== vendorText) assert.equal(await page.getByText(vendorText, { exact: true }).count(), 0)
            await page.evaluate(() => window.closeFixtureToasts())
            await notifications.waitFor({ state: 'hidden' })
        }
        async function pending(button) {
            await button.and(page.locator('button.is-loading:disabled')).waitFor()
        }
        const doubleClickSameTick = button => button.evaluate(element => { element.click(); element.click() })
        const hold = endpoint => {
            let release
            replies.set(endpoint, [new Promise(resolve => { release = resolve })])
            return release
        }
        const confirm = () => page.getByRole('dialog', { name: '重推确认' })
        const confirmRetry = () => confirm().getByRole('button', { name: '重推', exact: true }).click()

        await page.goto(fixture)
        let button = rowButton('单条任务11', '重推')
        await doubleClickSameTick(button)
        await pending(button)
        assert.equal(await rowButton('单条任务12', '重推').isEnabled(), true)
        await confirm().getByRole('button', { name: '取消', exact: true }).click()
        await confirm().waitFor({ state: 'hidden' })
        assert.equal(await button.isEnabled(), true)
        assert.equal(count(single), 0)
        assert.deepEqual(await notifications.allTextContents(), [])

        const releaseSingle = hold(single)
        await button.click()
        await confirmRetry()
        await pending(button)
        await doubleClickSameTick(button)
        releaseSingle(err(409, 409, 'submission_unconfirmed'))
        await toast('上次提交结果尚未确认，请等待核实，不要重复提交')
        assert.equal(count(single), 1)
        assert.equal(await button.isEnabled(), true)

        replies.set(single, [err(401, 401, 'not_found'), ok({ id: 31 })])
        await button.click()
        await confirmRetry()
        await toast('任务已重新加入队列')
        await button.waitFor({ state: 'hidden' })
        assert.equal(count(single), 3)
        assert.equal(await page.evaluate(() => sessionStorage.getItem('accessToken')), 'fixture-only-refreshed-token')

        await page.goto(`${fixture}?batch`)
        await page.getByRole('button', { name: '模拟批次', exact: true }).click()
        button = rowButton('批量子任务201', '失败重试')
        const second = rowButton('批量子任务202', '失败重试')
        const releaseBatch = hold(batch(201))
        await doubleClickSameTick(button)
        await pending(button)
        assert.equal(await second.isEnabled(), true)
        releaseBatch(err(400, 400, 'cancelled'))
        await toast('任务已取消，无法重试')
        assert.equal(count(batch(201)), 1)
        assert.equal(await button.isEnabled(), true)

        for (const [reply, message] of [
            [err(200, 409, 'not_failed'), '任务当前不是失败状态，请刷新列表'],
            [err(400, 400, 'source_unavailable'), '任务所需素材不可用，无法重试'],
            [err(404, 404, 'not_found'), '未找到任务，请刷新列表'],
            [err(409, 409, 'constructor'), fallback],
            [err(200, 400), fallback]
        ]) {
            replies.set(batch(201), [reply])
            await button.click()
            await toast(message)
            assert.equal(await button.isEnabled(), true)
        }

        replies.set(batch(202), [err(200, 401, 'not_found'), err(200, 401, 'not_found')])
        await second.click()
        await toast('身份认证失败，请重新登录', true)
        assert.equal(await page.evaluate(() => sessionStorage.getItem('accessToken')), null)
        assert.equal(count('/api/user/refresh-token/'), 2)
        await page.goto(`${fixture}?batch`)
        await page.getByRole('button', { name: '模拟批次', exact: true }).click()

        const releaseFirst = hold(batch(201))
        const releaseSecond = hold(batch(202))
        await button.click()
        await second.click()
        await pending(button)
        await pending(second)
        releaseFirst(ok({ id: 201 }))
        releaseSecond(ok({ id: 202 }))
        await button.waitFor({ state: 'hidden' })
        await second.waitFor({ state: 'hidden' })
        await page.getByRole('row').filter({ hasText: '批量子任务202' }).getByText('等待中', { exact: true }).waitFor()
        await page.evaluate(() => window.closeFixtureToasts())
        await notifications.first().waitFor({ state: 'hidden' })
        assert.equal(count(batch(201)), 7)
        assert.equal(count(batch(202)), 3)

        replies.set(other, [err(409, 409, 'cancelled')])
        await page.evaluate(() => window.requestOtherRetry())
        await toast(vendorText, true) // Unrelated routes retain their existing admin notification.
        assert.deepEqual(errors, [])
        assert.deepEqual(unexpected, [])
        assert.deepEqual(external, [])
        console.log('PASS: single + batch retry, all 5 reasons, legacy/unknown fallback, HTTP 401 refresh, business 401 logout, unchanged unrelated notification, no external requests')
    } catch (error) {
        console.error({ errors: [...new Set(errors)].slice(0, 3), unexpected, external, counts: Object.fromEntries(counts),
            body: (await page?.locator('body').innerText({ timeout: 1000 }).catch(() => '') || '').slice(0, 500) })
        throw error
    } finally {
        if (browser) await browser.close()
        await server.close()
    }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
