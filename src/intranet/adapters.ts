import type { IMenubarList } from '/@/type/store/layout'

export function legacyUser(record: any) {
    return {
        userId: record.user_id,
        username: record.username,
        name: record.name || record.username,
        email: record.email,
        phone: record.phone,
        status: record.status,
        role: record.role,
        photoUrl: record.photo_url || '',
        createTime: record.create_time,
        updateTime: record.update_time,
        tenantRoleIds: [], tenantRoleCodes: [], tenantRoleNames: [], tenantRoleProfiles: [],
        globalRoleCodes: [], globalRoleNames: [],
        permissionFlags: {
            canManageUsers: ['admin', 'user'].includes(record.role),
            canManageRoles: record.role === 'admin',
            canManageRolePermissions: record.role === 'admin',
            canManageTenantRoutes: false
        },
        dataScope: 'legacy', isPlatformSuperAdmin: false
    }
}

export function legacyRouteTree(records: IMenubarList[]): IMenubarList[] {
    const nodes = new Map<string, IMenubarList>()
    const roots: IMenubarList[] = []
    records.forEach(record => {
        const key = String(record.id)
        if (nodes.has(key)) throw new Error('旧菜单存在重复编号')
        nodes.set(key, { ...record, meta: { ...record.meta }, children: [] })
    })
    nodes.forEach(node => {
        const parent = nodes.get(String(node.parentId))
        if (!parent || Number(node.parentId) === 0) {
            roots.push(node)
            return
        }
        const seen = new Set([String(node.id)])
        let ancestor: IMenubarList | undefined = parent
        while (ancestor) {
            if (seen.has(String(ancestor.id))) throw new Error('旧菜单存在循环父子关系')
            seen.add(String(ancestor.id))
            ancestor = Number(ancestor.parentId) === 0 ? undefined : nodes.get(String(ancestor.parentId))
        }
        parent.children!.push(node)
    })
    return roots
}
