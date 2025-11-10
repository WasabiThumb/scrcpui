import * as ncp from "node:child_process";
import {env} from "process";
import {IpcMain, WebContents} from "electron";
import {
    ScreenManager,
    ScreenStream,
    ScreenStreamEvent,
    ScreenStreamEventMap,
    ScreenStreamOptions
} from "../common/screen";
import {Device} from "../common/device";
import {ToolManager} from "../common/tool";

//

function makeStreamArgs(device: Device, options?: ScreenStreamOptions): string[] {
    const args: string[] = [ "-s", device.id ];
    if (!options) return args;

    // Shorthand
    function ifdef<K extends keyof ScreenStreamOptions>(
        key: K,
        fn: (v: Required<ScreenStreamOptions>[K]) => void
    ) {
        const v = options[key];
        if (typeof v === "undefined") return;
        fn(v as Required<ScreenStreamOptions>[K]);
    }

    function eq(
        flag: string
    ): (v: unknown) => void {
        return (v) => args.push(`${flag}=${v}`);
    }

    function truthy(
        flag: string
    ): (v: boolean) => void {
        return (v) => {
            if (v) args.push(flag);
        };
    }

    // Options
    ifdef("audioBitRate", eq("--audio-bit-rate"));
    ifdef("audioBuffer", eq("--audio-buffer"));
    ifdef("audioCodec", eq("--audio-codec"));
    ifdef("audioDisabled", truthy("--no-audio"));
    ifdef("videoBitRate", eq("--video-bit-rate"));
    ifdef("videoBuffer", eq("--video-buffer"));
    ifdef("videoCodec", eq("--video-codec"));
    ifdef("videoCrop", (v) => args.push("--crop", v));
    ifdef("videoMaxFramerate", eq("--max-fps"));
    ifdef("windowFullscreen", truthy("--fullscreen"));
    ifdef("windowDisableScreensaver", truthy("--disable-screensaver"));

    return args;
}

class MainScreenStream implements ScreenStream {

    private static ID_COUNTER = 0;

    //

    readonly id: number;
    readonly device: Device;
    private readonly _process: ncp.ChildProcess;
    private readonly _callbacks: Record<string, ((event: unknown) => void)[]>;
    private _running: boolean;

    constructor(device: Device, process: ncp.ChildProcess) {
        this.id = MainScreenStream.ID_COUNTER++;
        this.device = device;
        this._process = process;
        this._callbacks = {};
        this._running = true;
    }

    //

    async getDevice(): Promise<Device> {
        return this.device;
    }

    on<T extends keyof ScreenStreamEventMap>(
        id: T,
        callback: (event: ScreenStreamEventMap[T]) => void
    ): void {
        let list = this._callbacks[id];
        if (!list) this._callbacks[id] = list = [];
        list.push(callback as unknown as (event: unknown) => void);
    }

    fire(event: ScreenStreamEvent): void {
        const list = this._callbacks[event.type];
        if (!list) return;
        for (const callback of list) {
            callback(event as unknown);
        }
    }

    async stop(): Promise<void> {
        this.close(true);
    }

    close(kill: boolean): void {
        if (!this._running) return;
        this._running = false;
        if (kill) this._process.kill("SIGINT");
        this.fire({ type: "end", code: this._process.exitCode });
    }

}

export class MainScreenManager implements ScreenManager {

    private readonly tool: ToolManager;
    private _activeStream: MainScreenStream | null;

    constructor(tool: ToolManager) {
        this.tool = tool;
        this._activeStream = null;
    }

    //

    async getActiveStream(): Promise<MainScreenStream | null> {
        return this._activeStream;
    }

    async startStream(device: Device, options?: ScreenStreamOptions): Promise<MainScreenStream> {
        const active = this._activeStream;
        if (active) throw new Error("Stream for device \"" + active.device.name + "\" is already active");

        const { adb, scrcpy, scrcpyServer } = await this.tool.getPaths();
        const args = makeStreamArgs(device, options);
        const proc: ncp.ChildProcess = ncp.spawn(
            scrcpy,
            args,
            {
                stdio: "pipe",
                env: {
                    ...env,
                    "ADB": adb,
                    "SCRCPY_SERVER_PATH": scrcpyServer
                }
            }
        );

        const stream = new MainScreenStream(device, proc);
        this.setupEvents(proc, stream);
        this._activeStream = stream;
        return stream;
    }

    setupMessaging(ipc: IpcMain): void {
        const lookupStream = ((id: number): MainScreenStream | null => {
            const active = this._activeStream;
            if (active && id === active.id) return active;
            return null;
        });

        ipc.handle("screen:getActiveStream", () => {
            const stream = this._activeStream;
            return stream && stream.id;
        });
        ipc.handle("screen:startStream", async (event, device: Device, options?: ScreenStreamOptions) => {
            const stream = await this.startStream(device, options);
            this.setupStreamMessaging(event.sender, stream);
            return stream.id;
        });
        ipc.handle("screenStream:device", (_, id: number) => {
            const stream = lookupStream(id);
            if (!stream) throw new Error(`Stale stream ID: ${id}`);
            return stream.device;
        });
        ipc.handle("screenStream:stop", async (_, id: number) => {
            const stream = lookupStream(id);
            if (!stream) return;
            await stream.stop();
        });
    }

    private setupStreamMessaging(wc: WebContents, stream: MainScreenStream): void {
        stream.on("log", (event) => {
            wc.send("screenStream:log", stream.id, event.channel, event.message);
        });
        stream.on("end", (event) => {
            wc.send("screenStream:end", stream.id, event.code);
        });
    }

    private setupEvents(proc: ncp.ChildProcess, stream: MainScreenStream): void {
        stream.on("end", () => {
            this._activeStream = null;
        });
        proc.stderr.setEncoding("utf8");
        proc.stderr.on("data", (data) => {
            stream.fire({
                type: "log",
                channel: "stderr",
                message: `${data}`
            });
        });
        proc.stdout.setEncoding("utf8");
        proc.stdout.on("data", (data) => {
            stream.fire({
                type: "log",
                channel: "stdout",
                message: `${data}`
            });
        });
        proc.on("close", () => {
            stream.close(false);
        });
    }

}
