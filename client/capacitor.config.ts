import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yunrc.todo',
  appName: '云日程',
  webDir: 'dist',
  server: {
    // 热更新：直接加载服务器上的最新版页面，更新无需重装 APK
    url: 'http://42.121.218.229/todo/',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
