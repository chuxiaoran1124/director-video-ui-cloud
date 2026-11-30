import { createApp } from 'vue'
import ElementPlus, { ElMessage, ElNotification } from 'element-plus'
import 'element-plus/dist/index.css'
import { pinia } from '/@/store'
import { useLayoutStore } from '/@/store/modules/layout'
import request from '/@/utils/request'
import GenerateVideo from '/@/views/GenerateMaterials/GenerateVideo.vue'
import GeneratePlan from '/@/views/GenerateMaterials/GeneratePlan.vue'

const layout = useLayoutStore(pinia)
layout.userInfo.isPlatformSuperAdmin = true
layout.setToken('fixture-only-expired-token')
const app = createApp(new URLSearchParams(location.search).has('batch') ? GeneratePlan : GenerateVideo)
app.use(pinia).use(ElementPlus).mount('#app')

Object.assign(window, {
    closeFixtureToasts: () => { ElMessage.closeAll(); ElNotification.closeAll() },
    requestOtherRetry: () => request({ url: '/api/material/fast-task/retry/12/', method: 'post' }).catch(() => {})
})
