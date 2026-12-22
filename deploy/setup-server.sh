#!/bin/bash
# 云日程 ECS 一键部署脚本（在服务器上以 root 执行）
# 部署内容：Node 24 + 后端 API(systemd) + nginx(/todo/ 静态 + /api 反代) + 每日备份
set -e

APP_DIR=/opt/todo-reminder
DATA_DIR=/var/lib/todo-reminder
CONF_DIR=/etc/todo-reminder
NODE_VER=v24.24.0
NODE_DIR=/opt/node
SRC=/tmp/todo-deploy

echo "== 1. 安装 Node ${NODE_VER} =="
if [ ! -x "$NODE_DIR/bin/node" ]; then
  curl -fsSL -o /tmp/node.tar.xz "https://registry.npmmirror.com/-/binary/node/${NODE_VER}/node-${NODE_VER}-linux-x64.tar.xz"
  mkdir -p "$NODE_DIR"
  tar -xJf /tmp/node.tar.xz -C "$NODE_DIR" --strip-components=1
  rm -f /tmp/node.tar.xz
fi
"$NODE_DIR/bin/node" -v
export PATH="$NODE_DIR/bin:$PATH"

echo "== 2. 部署文件 =="
rm -rf "$APP_DIR/server"
mkdir -p "$APP_DIR"
cp -r "$SRC/server" "$APP_DIR/server"
chown -R root:root "$APP_DIR"

mkdir -p "$DATA_DIR/backups" "$CONF_DIR"
id todoapp >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin todoapp
chown -R todoapp:todoapp "$DATA_DIR"

if [ ! -f "$CONF_DIR/app.env" ]; then
  SECRET=$(openssl rand -hex 32)
  cat > "$CONF_DIR/app.env" <<EOF
JWT_SECRET=$SECRET
DB_PATH=$DATA_DIR/app.db
PORT=3000
EOF
  chmod 600 "$CONF_DIR/app.env"
  echo "[ok] 已生成 $CONF_DIR/app.env"
else
  echo "[ok] $CONF_DIR/app.env 已存在，跳过"
fi

echo "== 3. npm install =="
cd "$APP_DIR/server"
"$NODE_DIR/bin/npm" install --omit=dev --registry=https://registry.npmmirror.com --no-fund --no-audit

echo "== 4. systemd 服务 =="
cp "$SRC/todo-reminder.service" /etc/systemd/system/todo-reminder.service
systemctl daemon-reload
systemctl enable todo-reminder >/dev/null 2>&1 || true
systemctl restart todo-reminder
sleep 1
systemctl is-active todo-reminder

echo "== 5. nginx =="
cp "$SRC/nginx-todo.conf" /etc/nginx/default.d/todo.conf
rm -rf /usr/share/nginx/html/todo
mkdir -p /usr/share/nginx/html/todo
cp -r "$SRC/web/." /usr/share/nginx/html/todo/
nginx -t
systemctl reload nginx

echo "== 6. 每日备份 cron =="
grep -q 'todo-reminder/server/backup' /etc/crontab 2>/dev/null || echo "30 3 * * * root /opt/node/bin/node /opt/todo-reminder/server/backup.mjs >> /var/log/todo-backup.log 2>&1" >> /etc/crontab

echo "== 完成 =="
curl -s http://127.0.0.1/api/health && echo
