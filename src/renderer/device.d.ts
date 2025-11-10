import { DeviceManager } from "../common/device";

declare global {
    interface Window {
        readonly device: DeviceManager;
    }
}
