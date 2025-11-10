import { ToolManager } from "../common/tool";

declare global {
    interface Window {
        readonly tool: ToolManager;
    }
}
