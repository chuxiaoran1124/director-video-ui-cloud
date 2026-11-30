import { useLayoutStore } from '/@/store/modules/layout'
import axios, { AxiosRequestConfig, AxiosResponse } from 'axios'
import { ElLoading, ElNotification } from 'element-plus'
import { VideoRetryError } from './videoRetry'

const GENERIC_MASKED_ERROR_MESSAGE = '请求失败，请联系管理员'
const SILENT_GATEWAY_STATUSES = new Set([504])
const AUTH_ENDPOINT_PATTERN = /\/user\/(login|logout|refresh-token|platform-login-entry|temporary-access)\//i
const VIDEO_RETRY_ENDPOINT = /^\/api\/material\/(?:video\/task\/retry\/\d+|video-batch\/child\/\d+\/retry)\/$/
const isVideoRetryRequest = (config?: AxiosRequestConfig) =>
    config?.method === 'post' && VIDEO_RETRY_ENDPOINT.test(config.url || '')
const ORIGINAL_MESSAGE_URL_PATTERNS = [
    /\/user\/login\/?$/i,
    /\/user\/refresh-token\/?$/i,
    /\/user\/platform-login-entry\/activate\/?$/i,
    /\/user\/temporary-access\/activate\/?$/i,
    /\/user\/temporary-access\/exchange\/?$/i
]
const ORIGINAL_MESSAGE_WHITELIST = new Set([
    '账号已停用，请联系管理员',
    '链接授权已过期，请联系管理员'
])

const request = axios.create({
    baseURL: import.meta.env.VITE_API_URL as string | undefined,
    timeout: 60000,
    headers: {
        'Content-Type': 'application/json;charset=UTF-8'
    }
})

const shouldMaskErrorMessage = () => {
    try {
        const layoutStore = useLayoutStore()
        return layoutStore.getUserInfo.isPlatformSuperAdmin !== true
    } catch (_error) {
        return true
    }
}

const shouldKeepOriginalMessage = (config: any, rawMessage: string) => {
    if (ORIGINAL_MESSAGE_WHITELIST.has(rawMessage)) {
        return true
    }

    const requestUrl = String(config?.url || '')
    return ORIGINAL_MESSAGE_URL_PATTERNS.some((pattern) => pattern.test(requestUrl))
}

const normalizeErrorMessage = (rawMessage: string, config?: any) => {
    const fallbackMessage = rawMessage || GENERIC_MASKED_ERROR_MESSAGE
    if (shouldKeepOriginalMessage(config, fallbackMessage)) {
        return fallbackMessage
    }
    return shouldMaskErrorMessage() ? GENERIC_MASKED_ERROR_MESSAGE : fallbackMessage
}

const buildRejectedError = (message: string, rawMessage: string, status?: number) => {
    return Object.assign(new Error(message), {
        rawMessage: shouldMaskErrorMessage() ? message : rawMessage,
        status
    })
}

const canRefreshRequest = (config: any) => Boolean(config && !config._authRetried && !AUTH_ENDPOINT_PATTERN.test(String(config.url || '')))

const refreshForRetry = async (config: any) => {
    const previousToken = String(config.headers?.Authorization || '')
    const currentToken = sessionStorage.getItem('accessToken') || ''
    if (!currentToken || previousToken === `Bearer ${currentToken}`) {
        await useLayoutStore().refreshSession()
    }
}

const errorHandler = async(error: any) => {
    error?.config?._loadingInstance?.close?.()
    const status = error?.response?.status
    const videoRetry = isVideoRetryRequest(error?.config)
    if (videoRetry && status !== 401) {
        throw new VideoRetryError(error?.response?.data?.data?.retryReason)
    }
    const detail = error?.response?.data?.detail
    const invalidPage = status === 404 && (detail === '无效页面。' || detail === 'Invalid page.')
    const rawMessage = videoRetry ? '身份认证失败，请重新登录' : error?.response?.data?.message || error?.message || '请求失败'
    const message = normalizeErrorMessage(rawMessage, error?.config)

    if (status === 401 && canRefreshRequest(error?.config)) {
        try {
            await refreshForRetry(error.config)
        } catch {
            if (!error.config.skipAuthRedirect) await useLayoutStore().forceLogout()
            return Promise.reject(error)
        }
        return request({ ...error.config, _authRetried: true, showLoading: false })
    }
    if (status === 401 && !error?.config?.skipAuthRedirect && !AUTH_ENDPOINT_PATTERN.test(String(error?.config?.url || ''))) {
        const layoutStore = useLayoutStore()
        await layoutStore.forceLogout()
    }

    // 网关超时仍交给调用方处理并保留日志，但不再为并行请求重复弹出全局通知。
    if (!error?.config?.silentError && !(error?.config?.silentInvalidPage && invalidPage) && !SILENT_GATEWAY_STATUSES.has(status)) {
        ElNotification({
            title: status ? `请求失败 ${status}` : '请求失败',
            message,
            type: 'error'
        })
    }

    return Promise.reject(Object.assign(buildRejectedError(message, rawMessage, status), { invalidPage }))
}

request.interceptors.request.use((config: any) => {
    // 列表轮询、详情刷新和下载都使用页面内的局部状态；全屏遮罩只允许业务动作显式开启。
    // 这样后台刷新不会把当前页面盖住，也避免下载视频时出现无关的整页闪屏。
    if (config.showLoading === true && !config.hideLoading) {
        config._loadingInstance = ElLoading.service({
            lock: true,
            text: '正在加载',
            spinner: 'el-icon-loading',
            background: 'rgba(3, 15, 28, 0.35)'
        })
    }

    const token = sessionStorage.getItem('accessToken')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
}, errorHandler)

request.interceptors.response.use(async(response: AxiosResponse<IResponse>) => {
    const payload = response.data
    ;(response.config as any)._loadingInstance?.close?.()

    if (response.data instanceof Blob) {
        return response
    }

    const code = Number(payload?.code)
    const isBusinessSuccess = code >= 200 && code < 300
    if (!isBusinessSuccess) {
        const videoRetry = isVideoRetryRequest(response.config)
        if (videoRetry && code !== 401) {
            throw new VideoRetryError(payload?.data?.retryReason)
        }
        const rawMessage = videoRetry ? '身份认证失败，请重新登录' : payload?.message || '系统出错，请联系管理员'
        const message = normalizeErrorMessage(rawMessage, response.config)
        if (code === 401 && canRefreshRequest(response.config)) {
            try {
                await refreshForRetry(response.config)
            } catch {
                if (!(response.config as any).skipAuthRedirect) await useLayoutStore().forceLogout()
                return Promise.reject(buildRejectedError(message, rawMessage, code))
            }
            return request({ ...response.config, _authRetried: true, showLoading: false })
        }
        if (code === 401 && !(response.config as any).skipAuthRedirect && !AUTH_ENDPOINT_PATTERN.test(String(response.config?.url || ''))) {
            const layoutStore = useLayoutStore()
            await layoutStore.forceLogout()
        }

        if (!(response.config as any).silentError && !SILENT_GATEWAY_STATUSES.has(code)) {
            ElNotification({
                title: code === 401 ? '身份认证失败' : '请求失败',
                message,
                type: 'error'
            })
        }
        return Promise.reject(buildRejectedError(message, rawMessage, code))
    }

    return response
}, errorHandler)

export default request
