import { IpcRenderer } from "electron";
import { ToolManager, ToolPaths } from "../common/tool";

export function createToolManager(ipc: IpcRenderer): ToolManager {
    return Object.freeze({
        async getVersion(): Promise<string | null> {
            return await ipc.invoke("tool:getVersion") as string | null;
        },
        async getLatestVersion(): Promise<string> {
            return await ipc.invoke("tool:getLatestVersion") as string | null;
        },
        async getLocation(): Promise<string> {
            return await ipc.invoke("tool:getLocation") as string;
        },
        async getPaths(): Promise<ToolPaths> {
            return await ipc.invoke("tool:getPaths") as ToolPaths;
        },
        async setVersion(version: string): Promise<void> {
            await ipc.invoke("tool:setVersion", version);
        },
        async isInstalled(): Promise<boolean> {
            return await ipc.invoke("tool:isInstalled") as boolean;
        },
        async install(): Promise<void> {
            await ipc.invoke("tool:install");
        },
        async uninstall(): Promise<void> {
            await ipc.invoke("tool:uninstall");
        }
    });
}
