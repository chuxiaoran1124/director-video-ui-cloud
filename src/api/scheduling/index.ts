import request from '/@/utils/request'

export interface IA2EQueueQuota {
    complex: number
    video: number
    audio: number
    image_to_video: number
    paused?: boolean
    limits?: {
        complex: number
        video: number
        audio: number
        image_to_video: number
    }
}

export function getA2EQueueQuota() {
    return request({
        url: '/api/scheduling/queue-quota/',
        method: 'get',
        hideLoading: true,
        silentError: true
    })
}

export function updateA2EQueueQuota(data: IA2EQueueQuota) {
    return request({
        url: '/api/scheduling/queue-quota/',
        method: 'post',
        data,
        hideLoading: true
    })
}
