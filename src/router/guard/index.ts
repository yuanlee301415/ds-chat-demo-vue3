import type { Router } from 'vue-router'
import { createLoadingBarGuard } from './loadingBar'
import { createTitleGuard } from './title'

export function setupRouterGuard(router: Router): void {
  createLoadingBarGuard(router)
  createTitleGuard(router)
}
