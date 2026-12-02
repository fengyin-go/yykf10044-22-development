<template>
  <section class="page rnd-route-page" data-testid="round-route">
    <header class="page-head">
      <div>
        <h2>施肥记录 · 手机续作</h2>
        <p class="page-desc">
          锁屏或退出后，技术员从这里恢复 N4 本轮分次施肥：凭条交班、剩余 25 克续施、领水与回执核销全程留痕。
        </p>
      </div>
      <div class="page-actions">
        <RouterLink class="btn" data-testid="round-back-to-module" to="/fertilizer">返回施肥记录列表</RouterLink>
        <RouterLink class="btn" to="/waterer/device">浇水员手机</RouterLink>
      </div>
    </header>
    <FertilizerRoundPanel />
  </section>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'

import FertilizerRoundPanel from '@/components/FertilizerRoundPanel.vue'
</script>
