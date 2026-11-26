import type { RouteRecordRaw } from 'vue-router'
import { Layout, HOME_ROUTE_NAME, NOT_FOUND_ROUTE_NAME, NOT_FOUND_PAGE } from '@/router/constants'
import { basicRoutes } from '@/router/routes/basic'

/*
 * 静态路由
 * - 所有角色公共路由
 * */
export const staticRoutes: RouteRecordRaw[] = [
  ...basicRoutes,

  {
    path: '/',
    name: 'ChatRoot',
    meta: { title: '对话', icon: 'i-mdi:home-outline' },
    component: Layout,
    children: [
      {
        path: '',
        name: HOME_ROUTE_NAME,
        component: () => import('@/views/chat/index.vue'),
      },
    ],
  },

  {
    path: '/:pathMatch(.*)*',
    name: NOT_FOUND_ROUTE_NAME,
    component: NOT_FOUND_PAGE,
  },
]
