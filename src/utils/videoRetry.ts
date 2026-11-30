function getRetryMessage(reason: unknown): string {
    switch (reason) {
        case 'submission_unconfirmed': return '上次提交结果尚未确认，请等待核实，不要重复提交'
        case 'cancelled': return '任务已取消，无法重试'
        case 'not_failed': return '任务当前不是失败状态，请刷新列表'
        case 'source_unavailable': return '任务所需素材不可用，无法重试'
        case 'not_found': return '未找到任务，请刷新列表'
        default: return '未能确认重试结果，请刷新列表查看任务状态'
    }
}

// Only the two video retry actions own the toast for this sanitized error.
export class VideoRetryError extends Error {
    constructor(reason: unknown) {
        super(getRetryMessage(reason))
    }
}
