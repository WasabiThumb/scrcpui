import { IpcRenderer } from "electron";
import {Device, DeviceManager, TcpipDevice, UsbDevice} from "../common/device";

export function createDeviceManager(ipc: IpcRenderer): DeviceManager {
    return Object.freeze({
        async startDaemon(): Promise<void> {
            await ipc.invoke("device:startDaemon");
        },
        async stopDaemon(): Promise<void> {
            await ipc.invoke("device:stopDaemon");
        },
        async getDevices(): Promise<Device[]> {
            return await ipc.invoke("device:getDevices") as Device[];
        },
        async activateTcpip(device: UsbDevice | string): Promise<boolean> {
            return await ipc.invoke("device:activateTcpip", device) as boolean;
        },
        async disconnectTcpip(device: TcpipDevice): Promise<void> {
            await ipc.invoke("device:disconnectTcpip", device);
        }
    });
}
