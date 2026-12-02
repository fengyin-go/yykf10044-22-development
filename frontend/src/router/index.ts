import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import FertilizerContinueView from '@/views/FertilizerContinueView.vue'
import WatererDeviceView from '@/views/WatererDeviceView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    // 分次施肥续作手机端（施肥手机）与浇水员离线手机端，必须放在通配模块路由之前按静态段匹配。
    { path: '/fertilizer/continue', name: 'fertilizer-continue', component: FertilizerContinueView },
    { path: '/waterer/device', name: 'waterer-device', component: WatererDeviceView },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
