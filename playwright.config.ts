import { defineConfig } from '@playwright/test'

const edge=process.env.PLAYWRIGHT_EDGE==='1'
export default defineConfig({
 testDir:'tests/e2e',timeout:35000,expect:{timeout:7000},fullyParallel:false,workers:1,
 use:{baseURL:process.env.WEB_ORIGIN??'http://localhost:5173',viewport:{width:1440,height:900},
  ...(edge?{channel:'msedge'}:{}),trace:'retain-on-failure'},
 reporter:'list',
})
