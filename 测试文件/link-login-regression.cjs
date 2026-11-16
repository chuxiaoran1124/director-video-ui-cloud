// Local-only browser regression. Every API request is intercepted; credentials are synthetic.
const { chromium } = require('playwright')
const assert = require('assert')

const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:31971'
const baseline = process.env.BASELINE === '1'
const json = (data, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(data) })
const ok = (data) => json({ code: 200, data, message: 'ok' })

async function scenario(browser, kind) {
    const context = await browser.newContext()
    const counts = { refresh: 0, activate: 0, foreign: 0 }
    await context.addInitScript(() => sessionStorage.setItem('accessToken', 'synthetic-expired'))
    await context.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.pathname.startsWith('/api/')) {
            if (url.pathname.includes('refresh-token')) {
                counts.refresh++
                if (kind === 'refreshSuccess' || kind === 'released') return route.fulfill(ok({ accessToken: 'synthetic-refreshed', currentTenant: { id: 1, tenantCode: 'mock' }, tenantList: [] }))
                return route.fulfill(json({ code: 401, message: 'expired' }, 401))
            }
            if (url.pathname.includes('temporary-access/activate')) {
                counts.activate++
                return route.fulfill(ok({ grantToken: 'synthetic-grant' }))
            }
            if (url.pathname.includes('platform-login-entry/status')) return route.fulfill(ok({ granted: true }))
            if (kind === 'refreshSuccess' || kind === 'released') {
                if (route.request().headers().authorization !== 'Bearer synthetic-refreshed') return route.fulfill(json({ code: 401, message: 'expired' }, 401))
                if (url.pathname.includes('current-user')) return route.fulfill(ok({ userId: 1, username: 'mock' }))
                if (url.pathname.includes('current-tenant')) return route.fulfill(ok({ id: 1, tenantCode: 'mock' }))
                if (url.pathname.includes('/tenant/list')) return route.fulfill(ok({ data: [] }))
                if (url.pathname.includes('get-route')) return route.fulfill(ok([]))
            }
            if (kind === 'business401') return route.fulfill(json({ code: 401, message: 'expired' }))
            return route.fulfill(json({ code: 401, message: 'expired' }, 401))
        }
        if (url.origin !== origin) { counts.foreign++; console.log(`blocked non-local request: ${url.origin}${url.pathname}`); return route.abort() }
        return route.continue()
    })
    try {
        if (kind === 'locked' || kind === 'released') {
            const holder = await context.newPage()
            await holder.goto(`${origin}/#/link-entry`)
            await holder.evaluate((release) => {
                window.lockHeld = new Promise(resolve => {
                    navigator.locks.request('director-video-refresh-cookie', async () => {
                        resolve()
                        await new Promise(resolve => { if (release) setTimeout(resolve, 900) })
                    })
                })
            }, kind === 'released')
            await holder.evaluate(() => window.lockHeld)
        }
        const page = await context.newPage()
        const start = Date.now()
        await page.goto(`${origin}/#/${kind === 'entry' ? 'link-entry?ticket=synthetic-ticket' : 'protected'}`, { waitUntil: 'domcontentloaded' })
        if (kind === 'locked' && baseline) {
            await page.waitForTimeout(6500)
            assert(!page.url().includes('/login'), 'baseline lock unexpectedly resolved')
            assert.strictEqual(counts.refresh, 0)
            console.log('baseline: held cross-tab lock leaves navigation pending after 6.5s; refresh calls=0')
            return
        }
        if (kind === 'refreshSuccess' || kind === 'released') {
            await page.waitForURL(/#\/error\/404/, { timeout: 6000 })
            assert.strictEqual(await page.evaluate(() => sessionStorage.getItem('accessToken')), 'synthetic-refreshed')
            assert.strictEqual(counts.refresh, 1)
            console.log(`${kind}: refreshed session reached protected routing in ${Date.now() - start}ms; refresh=1`)
            return
        }
        await page.waitForURL(/#\/login/, { timeout: kind === 'locked' ? 9000 : 6000 })
        await page.getByText('用户名', { exact: true }).waitFor({ timeout: 6000 })
        const elapsed = Date.now() - start
        if (kind === 'entry') {
            assert.strictEqual(counts.activate, 1)
            assert.strictEqual(counts.refresh, 0)
            assert(page.url().includes('entry=link'))
        } else if (kind === 'locked') {
            assert.strictEqual(counts.refresh, 0, 'must not rotate without acquiring lock')
            assert(elapsed >= 4500 && elapsed < 9000)
        } else {
            assert(counts.refresh > 0)
            if (!baseline) {
                assert(counts.refresh <= 2)
                assert(page.url().includes('sessionExpired=1'))
            }
        }
        console.log(`${kind}: login form reached in ${elapsed}ms; refresh=${counts.refresh}; activation=${counts.activate}`)
    } catch (error) {
        console.error(`${kind}: ${error.message}; counts=${JSON.stringify(counts)}`)
        throw error
    } finally {
        await context.close()
    }
}

;(async () => {
    const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
    try {
        for (const kind of baseline ? ['entry', 'http401', 'business401', 'locked'] : ['entry', 'http401', 'business401', 'refreshSuccess', 'released', 'locked']) await scenario(browser, kind)
    } finally {
        await browser.close()
    }
})().catch(error => { console.error(error.message); process.exitCode = 1 })
