import {app, ipcMain, BrowserWindow} from 'electron';
import started from 'electron-squirrel-startup';
import path from 'node:path';
import {MainToolManager} from "./main/tool";
import {MainDeviceManager} from "./main/device";
import {MainScreenManager} from "./main/screen";

//

function configure() {
    // Create ToolManager (window.tool)
    const toolDir = path.join(app.getPath("userData"), "tool");
    const toolManager = new MainToolManager(toolDir);
    toolManager.setupMessaging(ipcMain);

    // Create DeviceManager (window.device)
    const deviceManager = new MainDeviceManager(toolManager);
    deviceManager.setupMessaging(ipcMain);

    // Create ScreenManager (window.screens)
    const screenManager = new MainScreenManager(toolManager);
    screenManager.setupMessaging(ipcMain);
}

function createWindow() {
    const w = new BrowserWindow({
        width: 800,
        height: 600,
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            sandbox: true
        },
    });

    // Setup CSP
    const { session } = w.webContents;
    session.webRequest.onHeadersReceived((details, callback) => {
        callback({
            responseHeaders: {
                ...details.responseHeaders,
                'Content-Security-Policy': ['default-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' blob:;']
            }
        });
    });

    // Load content
    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
        w.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    } else {
        w.loadFile(
            path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
        );
    }
}

//

if (started) app.quit();

app.on('ready', () => {
    configure();
    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
