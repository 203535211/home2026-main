// [MPA] 登录页入口（独立页 /admin/login/）：已登录则先回跳，再挂载登录视图。
import LoginView from '@/views/LoginView.vue'
import { bootLogin } from '@/lib/boot'
import { redirectIfAuthed } from '@/lib/guard'

if (!redirectIfAuthed()) bootLogin(LoginView)
