const { app, BrowserWindow, Tray, Menu, nativeImage } = require('electron');
const path = require('path');

let win = null;
let tray = null;
let quitting = false;

function createWindow() {
  win = new BrowserWindow({
    width: 430,
    height: 800,
    minWidth: 370,
    minHeight: 620,
    autoHideMenuBar: true,
    title: '云日程',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  // 热更新：直接加载服务器上的最新版页面，更新无需重装安装包
  win.loadURL('http://42.121.218.229/todo/');
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      win.hide();
    }
  });
  win.on('closed', () => {
    win = null;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      win.show();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();

    const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
    tray = new Tray(icon.resize({ width: 16, height: 16 }));
    tray.setToolTip('云日程 - 待办与提醒');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '打开云日程', click: () => { if (win) { win.show(); win.focus(); } } },
        { type: 'separator' },
        {
          label: '退出',
          click: () => {
            quitting = true;
            app.quit();
          },
        },
      ]),
    );
    tray.on('click', () => {
      if (win) {
        win.show();
        win.focus();
      }
    });

    app.on('activate', () => {
      if (win) win.show();
    });
  });

  // 关闭窗口不退出，常驻托盘；真正的退出走托盘菜单
  app.on('window-all-closed', () => {});
}
