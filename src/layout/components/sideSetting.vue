<template>
    <el-icon :size='32' class='text-2xl px-2 py-1 cursor-pointer rounded-l-md' @click='drawer=!drawer'><el-icon-tools /></el-icon>
    <el-drawer v-model='drawer' title='系统布局配置' size='320px' @open='handleDrawerOpen'>
        <div class='pt-4'>
            <p class='py-2'>整体风格设置</p>
            <el-row :gutter='20'>
                <el-col v-for='(val,index) in theme' :key='index' :span='8'>
                    <div class='flex shadow-lg border border-gray-100 w-18 cursor-pointer m-1' @click='changeTheme(index)'> 
                        <div class='flex flex-col w-4 h-12'>
                            <div class='h-3' :style='{"backgroundColor": (val.logoBg || val.sidebarBg)}' />
                            <div class='flex-1' :style='{"backgroundColor": val.sidebarBg}' />
                        </div>
                        <div class='flex flex-col flex-1'>
                            <div class='h-3' :style='{"backgroundColor": val.navbarBg || "#fff"}' />
                            <div v-if='getSetting.showTags' class='h-2' :style='{"backgroundColor": val.tagsBg || "#fff"}' />
                            <div class='flex-1 relative' :style='{"backgroundColor": val.mainBg}'>
                                <el-icon v-if='getSetting.theme===index' class='absolute left-2/4 top-2/4 transform -translate-x-2/4 -translate-y-2/4' :style='{"color": getSetting.color.primary}'><el-icon-check /></el-icon>
                            </div>
                        </div>
                    </div>
                </el-col>
            </el-row>

            <p class='py-2'>导航模式</p>
            <el-row :gutter='20'>
                <el-col :span='8'>
                    <div class='flex shadow-lg border border-gray-100 w-18 cursor-pointer m-1' @click='changemenubarMode("vertical")'> 
                        <div class='flex flex-col w-4 h-12' :style='{"backgroundColor": (theme[getSetting.theme].logoBg || theme[getSetting.theme].sidebarBg)}' />
                        <div class='flex flex-col flex-1'>
                            <div class='h-3' :style='{"backgroundColor": theme[getSetting.theme].tagsBg || "#fff"}' />
                            <div class='flex-1 relative' :style='{"backgroundColor": theme[getSetting.theme].mainBg}'>
                                <el-icon v-if='getSetting.mode==="vertical"' class='absolute left-2/4 top-2/4 transform -translate-x-2/4 -translate-y-2/4' :style='{"color": getSetting.color.primary}'><el-icon-check /></el-icon>
                            </div>
                        </div>
                    </div>
                </el-col>
                <el-col :span='8'>
                    <div class='flex flex-col shadow-lg border border-gray-100 w-18 cursor-pointer m-1 h-12' @click='changemenubarMode("horizontal")'> 
                        <div class='flex flex-col h-4' :style='{"backgroundColor": (theme[getSetting.theme].logoBg || theme[getSetting.theme].sidebarBg)}' />
                        <div class='flex flex-col flex-1'>
                            <div class='flex-1 relative' :style='{"backgroundColor": theme[getSetting.theme].mainBg}'>
                                <el-icon v-if='getSetting.mode==="horizontal"' class='absolute left-2/4 top-2/4 transform -translate-x-2/4 -translate-y-2/4' :style='{"color": getSetting.color.primary}'><el-icon-check /></el-icon>
                            </div>
                        </div>
                    </div>
                </el-col>
            </el-row>
    
            <div class='mt-5 text-sm'>
                <div class='flex justify-between items-center py-1'>
                    <div>开启 Tags-View</div>
                    <el-switch v-model='showTags' />
                </div>
                <div class='flex justify-between items-center py-1'>
                    <div>主题色</div>
                    <layout-theme />
                </div>
                <div class='flex justify-between items-center py-1'>
                    <div>菜单支持拼音搜索</div>
                    <el-switch v-model='showPinyinSearch' />
                </div>
            </div>

            <template v-if='isIntranet && isAdmin'>
                <el-divider />
                <div class='quota-panel'>
                    <div class='quota-title'>处理额度</div>
                    <div class='quota-description'>控制 A2E 任务进入执行状态的并发数量。</div>
                    <div v-for='item in quotaItems' :key='item.key' class='quota-row'>
                        <div class='quota-label'>
                            <span>{{ item.label }}</span>
                            <small>{{ item.description }}</small>
                        </div>
                        <el-input-number
                            v-model='quotaForm[item.key]'
                            :min='0'
                            :max='quotaLimits[item.key]'
                            :step='1'
                            :precision='0'
                            controls-position='right'
                            size='small'
                        />
                    </div>
                    <div class='quota-hint'>设置为 0 表示暂停该类任务。</div>
                    <el-button
                        type='primary'
                        size='small'
                        :loading='quotaSaving'
                        @click='saveQuota'
                    >保存额度</el-button>
                </div>
            </template>
        </div>
    </el-drawer>
</template>

<script lang='ts'>
import { computed, defineComponent, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import theme from '/@/config/theme'
import { isIntranet } from '/@/config/deploymentProfile'
import { useLayoutStore } from '/@/store/modules/layout'
import LayoutTheme from '/@/layout/components/theme.vue'
import { getA2EQueueQuota, IA2EQueueQuota, updateA2EQueueQuota } from '/@/api/scheduling'

export default defineComponent ({
    name: 'LayoutSideSetting',
    components: {
        LayoutTheme
    },
    setup() {
        const { changeTheme, getSetting, getUserInfo, changeTagsSetting, changePinSearchSetting, changemenubarMode } = useLayoutStore()
        const drawer = ref(false)
        const showTags = ref(getSetting.showTags)
        const showPinyinSearch = ref(getSetting.usePinyinSearch)
        const quotaSaving = ref(false)
        const quotaForm = reactive<IA2EQueueQuota>({ complex: 2, video: 2, audio: 1, image_to_video: 1 })
        const quotaLimits = reactive({ complex: 2, video: 2, audio: 1, image_to_video: 1 })
        const quotaItems = [
            { key: 'complex' as const, label: '复杂任务线程', description: '控制复杂任务进入处理状态' },
            { key: 'video' as const, label: '视频线程', description: '限制视频生成并发数量' },
            { key: 'audio' as const, label: '音频线程', description: '控制音频生成并发数量' },
            { key: 'image_to_video' as const, label: '图生视频线程', description: '控制纯图片形象生成并发数量' }
        ]
        const isAdmin = computed(() => {
            const info = getUserInfo
            const roles = Array.isArray(info.role) ? info.role : [info.role]
            return roles.some(role => String(role || '').trim().toLowerCase() === 'admin')
        })

        const loadQuota = async () => {
            if (!isIntranet || !isAdmin.value) return
            try {
                const res = await getA2EQueueQuota()
                const data = res.data?.data || {}
                quotaForm.complex = Number(data.complex ?? quotaForm.complex)
                quotaForm.video = Number(data.video ?? quotaForm.video)
                quotaForm.audio = Number(data.audio ?? quotaForm.audio)
                quotaForm.image_to_video = Number(data.image_to_video ?? quotaForm.image_to_video)
                quotaLimits.complex = Number(data.limits?.complex ?? quotaLimits.complex)
                quotaLimits.video = Number(data.limits?.video ?? quotaLimits.video)
                quotaLimits.audio = Number(data.limits?.audio ?? quotaLimits.audio)
                quotaLimits.image_to_video = Number(data.limits?.image_to_video ?? quotaLimits.image_to_video)
            } catch {
                ElMessage.error('获取处理额度失败')
            }
        }

        const handleDrawerOpen = () => {
            loadQuota()
        }

        const saveQuota = async () => {
            quotaSaving.value = true
            try {
                const res = await updateA2EQueueQuota({
                    complex: Number(quotaForm.complex),
                    video: Number(quotaForm.video),
                    audio: Number(quotaForm.audio),
                    image_to_video: Number(quotaForm.image_to_video)
                })
                const data = res.data?.data || {}
                quotaForm.complex = Number(data.complex ?? quotaForm.complex)
                quotaForm.video = Number(data.video ?? quotaForm.video)
                quotaForm.audio = Number(data.audio ?? quotaForm.audio)
                quotaForm.image_to_video = Number(data.image_to_video ?? quotaForm.image_to_video)
                ElMessage.success('处理额度已保存')
            } catch {
                ElMessage.error('保存处理额度失败')
            } finally {
                quotaSaving.value = false
            }
        }

        watch(() => showTags.value, () => changeTagsSetting(showTags.value))
        watch(() => showPinyinSearch.value, () => changePinSearchSetting(showPinyinSearch.value))

        return {
            drawer,
            isIntranet,
            theme: theme(),
            changeTheme,
            getSetting,
            showTags,
            showPinyinSearch,
            changemenubarMode,
            isAdmin,
            quotaItems,
            quotaForm,
            quotaLimits,
            quotaSaving,
            handleDrawerOpen,
            saveQuota
        }
    }
})
</script>

<style scoped>
.quota-panel {
    padding: 12px;
    border: 1px solid #dbe7f5;
    border-radius: 8px;
    background: #f8fbff;
}

.quota-title {
    font-size: 15px;
    font-weight: 600;
    color: #1f2937;
}

.quota-description,
.quota-hint {
    margin-top: 4px;
    color: #8b98a9;
    font-size: 12px;
    line-height: 1.5;
}

.quota-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 14px;
}

.quota-label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    color: #303133;
}

.quota-label small {
    margin-top: 2px;
    color: #8b98a9;
    font-size: 11px;
    line-height: 1.4;
}

.quota-hint {
    margin-bottom: 10px;
}
</style>
