import { ScreenManager } from "../common/screen";

declare global {
    interface Window {
        readonly screens: ScreenManager;
    }
}
