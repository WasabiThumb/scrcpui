import { ipcRenderer, contextBridge } from "electron";
import { createToolManager } from "./preload/tool";
import {createDeviceManager} from "./preload/device";
import {createScreenManager} from "./preload/screen";

// Expose ToolManager (window.tool)
contextBridge.exposeInMainWorld(
    "tool",
    createToolManager(ipcRenderer)
);

// Expose DeviceManager (window.device)
contextBridge.exposeInMainWorld(
    "device",
    createDeviceManager(ipcRenderer)
);

// Expose ScreenManager (window.screens)
contextBridge.exposeInMainWorld(
    "screens",
    createScreenManager(ipcRenderer)
);