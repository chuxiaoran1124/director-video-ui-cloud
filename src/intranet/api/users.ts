import request from '/@/utils/request'

const post = (action: string, data: any) => request({ url: `/api/users/${action}/`, method: 'post', data })
export const getUserList = (data: any) => post('list', data)
export const createUser = (data: any) => post('create', { ...data, password: data.password || '123456' })
export const userUpdate = (data: any) => post('update', data)
export const userDelete = (data: any) => post('delete', data)
export const changePassword = (data: any) => post('change-password', data)
export const getRoleList = () => request({ url: '/api/users/get-role-list/', method: 'get' })
