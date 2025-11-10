
export type UsbDevice = {
    readonly id: string;
    readonly type: "usb";
    readonly name: string;
};

export type TcpipDevice = {
    readonly id: string;
    readonly type: "tcpip";
    readonly name: string;
    readonly ip: string;
    readonly port: number;
};

export type Device = UsbDevice |
    TcpipDevice;

export type DeviceManager = {

    startDaemon(): Promise<void>;

    stopDaemon(): Promise<void>;

    getDevices(): Promise<Device[]>;

    activateTcpip(device: UsbDevice | string): Promise<boolean>;

    disconnectTcpip(device: TcpipDevice): Promise<void>;

};
