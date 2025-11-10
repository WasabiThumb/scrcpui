import * as ncp from "node:child_process";
import {IpcMain} from "electron";
import {Device, DeviceManager, TcpipDevice, UsbDevice} from "../common/device";
import {ToolManager, ToolPaths} from "../common/tool";
import {StringBuilder} from "../common/string";

//

const AUTO_PORT = 5555;

type ResolvingDevice = (Omit<TcpipDevice, "name"> & { name: string | Promise<string> }) |
    (Omit<UsbDevice, "name"> & { name: string | Promise<string> });

export class MainDeviceManager implements DeviceManager {

    private readonly tool: ToolManager;
    private readonly nameCache: Record<string, string>;

    constructor(tool: ToolManager) {
        this.tool = tool;
        this.nameCache = {};
    }

    //

    async startDaemon(): Promise<void> {
        await this.exec("adb", "start-server");
    }

    async stopDaemon(): Promise<void> {
        await this.exec("adb", "kill-server");
    }

    async getDevices(): Promise<Device[]> {
        const output = await this.exec("adb", "devices");
        const lines = output.split(/\r?\n/);
        const list: ResolvingDevice[] = [];

        let inList = false;
        for (const line of lines) {
            if (!inList) {
                if ("List of devices attached" === line) inList = true;
                continue;
            } else if (line.length === 0) {
                break;
            }

            const id = line.split(/\s/)[0];
            const name = this.deviceName(id);
            const match = /^((?:25[0-5]|2[0-4]\d|1\d\d|\d\d?)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|\d\d?)){3}):(\d{1,5})$/.exec(id);
            let device: ResolvingDevice;

            if (match) {
                device = {
                    id, name,
                    type: "tcpip",
                    ip: match[1],
                    port: parseInt(match[2])
                };
            } else {
                device = {
                    id, name,
                    type: "usb"
                };
            }
            list.push(device);
        }

        for (const dev of list) {
            dev.name = await dev.name;
        }
        return list as Device[];
    }

    async activateTcpip(device: UsbDevice | string): Promise<boolean> {
        const id = (typeof device === "string") ?
            device : `${device.id}`;

        // Determine local IP address
        const route = await this.exec("adb", "-s", id, "shell", "ip", "route");
        const match = /src\s((?:25[0-5]|2[0-4]\d|1\d\d|\d\d?)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|\d\d?)){3})/
            .exec(route);
        if (!match) return false;
        const ip: string = match[1];

        // Enable TCPIP over AUTO_PORT
        await this.exec("adb", "-s", id, "tcpip", `${AUTO_PORT}`);

        // Connect to IP:AUTO_PORT
        const result = await this.exec("adb", "connect", `${ip}:${AUTO_PORT}`);
        return result.indexOf("connected") !== -1;
    }

    async disconnectTcpip(device: TcpipDevice): Promise<void> {
        await this.exec("adb", "disconnect", `${device.ip}:${device.port}`);
    }

    setupMessaging(ipc: IpcMain): void {
        ipc.handle("device:startDaemon", () => this.startDaemon());
        ipc.handle("device:stopDaemon", () => this.stopDaemon());
        ipc.handle("device:getDevices", () => this.getDevices());
        ipc.handle("device:activateTcpip", (_, dev) => this.activateTcpip(dev));
        ipc.handle("device:disconnectTcpip", (_, dev) => this.disconnectTcpip(dev));
    }

    private async deviceName(id: string): Promise<string> {
        let name: string = this.nameCache[id];
        if (!name) {
            try {
                name = await Promise.race([
                    this.exec("adb", "-s", id, "shell", "getprop", "ro.product.model"),
                    new Promise<string>((_, reject) => {
                        // 200ms timeout
                        setTimeout(reject, 200);
                    })
                ]);
                name = name.split(/\r?\n/)[0];
            } catch (ignored) {
                return "unknown";
            }
            this.nameCache[id] = name;
        }
        return name;
    }

    private async exec(tool: keyof ToolPaths, ...args: string[]): Promise<string> {
        const paths = await this.tool.getPaths();
        const executable = paths[tool];
        const proc = ncp.spawn(
            executable,
            args,
            { stdio: "pipe" }
        );

        const output = new StringBuilder();
        proc.stderr.setEncoding("utf8");
        proc.stderr.on("data", (data) => {
            output.append(`${data}`);
        })
        proc.stdout.setEncoding("utf8");
        proc.stdout.on("data", (data) => {
            output.append(`${data}`);
        });

        return new Promise((resolve, reject) => {
            proc.on("close", (code) => {
                if (code !== 0) {
                    reject(`${tool} exited with non-zero status code ${code}`);
                } else {
                    resolve(output.toString());
                }
            });
        });
    }

}
