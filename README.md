# 云日程 - 多端同步的待办与日程提醒

开源地址：https://github.com/ny823/yun-schedule （MIT 协议）

数据存储在自己的阿里云 ECS 服务器（`42.121.218.229`），到点自动通过 QQ机器人/微信ClawBot/短信/Server酱 等渠道推送提醒（即使电脑和手机都不开机也能收到）。

## 安装包

- Windows 桌面版：`release/云日程-Windows安装包-1.2.0.exe`（安装后常驻托盘，关窗不退出）
- 安卓版：`release/云日程-安卓-1.2.apk`（手机浏览器下载安装，需允许"未知来源"；首次提示通知权限请允许）
- 网页版（任何设备可用）：http://42.121.218.229/todo/

三端数据互通，首次打开先注册账号（用户名 2-20 位，密码至少 6 位）。

## 热更新（1.2.0 起）

1.2.0 是最后一个需要手动安装的版本。桌面版和安卓版启动时直接加载服务器上的最新页面，
之后所有界面/功能更新只需更新服务器（网页版同源），客户端打开即自动生效，无需重新下载安装。
仅当改动涉及原生层（安卓后台提醒的底层代码、应用图标等）时才需要重装。

## 微信提醒配置（重要）

推荐方式（最醒目，提醒像聊天消息直接弹出）：

1. 手机微信扫码打开 pushplus.plus 登录（免费），复制你的 token
2. PushPlus「个人中心」→「渠道配置」→「微信ClawBot」→ 扫码绑定 → 给「微信ClawBot」主动发一条消息激活
3. 打开 App →「我的」→ PushPlus，粘贴 token，提醒方式选「微信ClawBot」→ 保存 →「发送测试」
4. 微信里「微信ClawBot」会像好友一样直接发消息给你

注意微信官方限制：每下发10条消息后需主动给 ClawBot 发一条消息才能继续；24小时内需互动一次。

其他可选通道（可同时开启，服务器会推送到所有已配置通道）：

- 微信服务号 / 短信（0.1元/条，需绑手机+积分）/ 语音电话：PushPlus 提醒方式里切换
- 安卓后台提醒：APP 关闭后每 15 分钟检查，到点弹系统通知（免费，设置页可开关）
- 钉钉群机器人：钉钉建群 → 智能群助手 → 自定义机器人 → 关键词填「日程」→ 复制 webhook（加签方式另填 SEC 密钥）
- 企业微信群机器人：仅付费认证企业可创建
- Server酱：sct.ftqq.com 微信扫码获取 SendKey，消息在微信「服务通知」

之后每个到期待办（按你设置的提前时间）服务器都会推送。电脑和手机都不开机也能收到（除安卓后台提醒外）。

## 功能

- 今日视图（逾期/今天/未安排日期/已完成 + 完成进度）
- 月历视图（点击日期查看/添加当天安排）
- 待办列表（全部/未完成/已完成，按日期分组）
- 待办支持：日期时间、备注、优先级、提前提醒（准时~提前1天）、重复（每天/每周/每月/每年）、多个日期时间点（每个时间点独立提醒和完成）
- 重复任务完成后自动滚动到下一次；应用打开时也会弹本机通知

## 服务器部署结构

- 后端：Node 24 + Express + SQLite（内置 `node:sqlite`，无编译依赖）
  - 代码：`/opt/todo-reminder/server`，systemd 服务 `todo-reminder`（监听 127.0.0.1:3000）
  - 数据：`/var/lib/todo-reminder/app.db`，每日 3:30 自动备份到同目录 `backups/`（保留 14 天）
  - 配置：`/etc/todo-reminder/app.env`（JWT_SECRET 等，600 权限）
- 前端：`/usr/share/nginx/html/todo/`，nginx 配置 `/etc/nginx/default.d/todo.conf`（/todo/ 静态 + /api 反代）
- 原影视网站（根路径）不受影响

## 重新构建 / 部署

```bash
# 后端本地运行
cd server && npm install && JWT_SECRET=xxx npm start

# 网页版构建（base=/todo/）
cd client && npm run build:web

# Windows 安装包（输出到 ASCII 路径，NSIS 不支持中文路径）
cd client && npm run build:desktop
cd ../desktop && npm run dist  # 需设置 ELECTRON_MIRROR 等镜像环境变量

# 安卓 APK（需 JDK17 + Android SDK，见 build-tools）
cd client && npm run build:android && npx cap sync android
cd android && ./gradlew assembleRelease   # JAVA_HOME/ANDROID_HOME 指向 D:\AI_work_space\QoderCN\build-tools

# 部署到 ECS（workbench CLI 已配置）
tar czf /tmp/todo-deploy.tar.gz server/src server/package.json server/package-lock.json server/backup.mjs client/dist deploy/*
workbench upload /tmp/todo-deploy.tar.gz /tmp/ -i i-bp1j9cw9e6dxdgowyguk -r cn-hangzhou
workbench exec -i i-bp1j9cw9e6dxdgowyguk -r cn-hangzhou -c "cd /tmp && tar xzf todo-deploy.tar.gz && bash todo-deploy/setup-server.sh"
```

## 重要文件

- 安卓签名密钥：`client/android/app/yunrc-release.keystore`（密码 yunrc2026，别名 yunrc）——请妥善保管，升级 APK 必须用同一密钥签名
- 服务端数据库备份：`/var/lib/todo-reminder/backups/`
