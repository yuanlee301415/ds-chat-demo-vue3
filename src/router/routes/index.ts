import type { RouteRecordRaw } from 'vue-router'
import HomeView from '@/views/home/index.vue'
import { Layout, HOME_ROUTE_NAME, NOT_FOUND_ROUTE_NAME, NOT_FOUND_PAGE } from '@/router/constants'
import { basicRoutes } from '@/router/routes/basic'
import { testRoutes } from '@/router/routes/modules/test'

/*
 * 静态路由
 * - 所有角色公共路由
 * */
export const staticRoutes: RouteRecordRaw[] = [
  ...basicRoutes,

  {
    path: '/',
    name: 'HomeRoot',
    meta: { title: '首页', icon: 'i-mdi:home-outline' },
    component: Layout,
    children: [
      {
        path: '',
        name: HOME_ROUTE_NAME,
        component: HomeView,
      },
    ],
  },

  testRoutes,

  {
    path: '/:pathMatch(.*)*',
    name: NOT_FOUND_ROUTE_NAME,
    component: NOT_FOUND_PAGE,
  },
]

/*
 * 动态路由
 * - 有权限限制，根据用户角色动态添加
 * */
export const dynamicRoutes: RouteRecordRaw[] = []
