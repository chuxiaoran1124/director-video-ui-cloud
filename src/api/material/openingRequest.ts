import request from '/@/utils/request'

export function getOpeningRequestPage(data: any) {
    return request({
        url: '/api/material/opening-request/paginate/',
        method: 'post',
        data
    })
}

export function getOpeningRequestStats(data: any = {}) {
    return request({
        url: '/api/material/opening-request/stats/',
        method: 'post',
        data
    })
}

export function saveOpeningRequestDraft(data: any) {
    return request({
        url: '/api/material/opening-request/save-draft/',
        method: 'post',
        data
    })
}

export function submitOpeningRequest(data: any) {
    return request({
        url: '/api/material/opening-request/submit/',
        method: 'post',
        data
    })
}

export function receiveOpeningRequest(id: number | string) {
    return request({
        url: `/api/material/opening-request/${id}/receive/`,
        method: 'post'
    })
}

export function resolveOpeningRequestMedia(url: string) {
    return request({
        url: '/api/material/opening-request/resolve-media/',
        method: 'post',
        data: { url },
        hideLoading: true
    } as any)
}

export function withdrawOpeningRequest(id: number | string) {
    return request({
        url: `/api/material/opening-request/${id}/withdraw/`,
        method: 'post'
    })
}

export function reinitiateOpeningRequest(id: number | string) {
    return request({
        url: `/api/material/opening-request/${id}/reinitiate/`,
        method: 'post'
    })
}

export function returnOpeningRequest(id: number | string, supplementNote: string) {
    return request({
        url: `/api/material/opening-request/${id}/return/`,
        method: 'post',
        data: { supplementNote }
    })
}

export function saveOpeningRequestResults(id: number | string, results: any[]) {
    return request({
        url: `/api/material/opening-request/${id}/save-results/`,
        method: 'post',
        data: { results }
    })
}

export function completeOpeningRequest(id: number | string, results: any[]) {
    return request({
        url: `/api/material/opening-request/${id}/complete/`,
        method: 'post',
        data: { results }
    })
}

export function getOpeningRequestRecentSupplement() {
    return request({
        url: '/api/material/opening-request/supplement/recent/',
        method: 'post'
    })
}
