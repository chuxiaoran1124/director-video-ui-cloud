import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import VoicePicker from '../src/components/StandaloneAudioTools/VoicePicker.vue'

createApp({ render: () => h(VoicePicker, { modelValue: null }) }).use(createPinia()).use(ElementPlus).mount('#app')
