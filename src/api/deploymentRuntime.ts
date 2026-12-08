import request from '/@/utils/request'
import { isIntranet } from '/@/config/deploymentProfile'
import { getTenantDetail } from '/@/api/tenant'

export function getDeploymentRuntimeConfig(tenantId?: number) {
  return isIntranet
    ? request({ url: '/api/runtime/config/', method: 'get' })
    : getTenantDetail(tenantId)
}
