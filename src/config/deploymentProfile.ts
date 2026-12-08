export const deploymentProfile = (import.meta.env.VITE_DEPLOY_PROFILE || 'cloud') as 'cloud' | 'intranet'
export const isIntranet = deploymentProfile === 'intranet'
