import {IpcRenderer} from "electron";
import {
    ScreenManager,
    ScreenStream,
    ScreenStreamEvent,
    ScreenStreamEventMap,
    ScreenStreamOptions
} from "../common/screen";
import {Device} from "../common/device";

//

type PreloadScreenStream = ScreenStream &
    { fire(event: ScreenStreamEvent): void };

function createScreenStream(ipc: IpcRenderer, id: number): PreloadScreenStream {
    const events: Record<string, ((event: unknown) => void)[]> = {};
    return {
        async getDevice(): Promise<Device> {
            return await ipc.invoke("screenStream:device", id) as Device;
        },
        fire(event: ScreenStreamEvent): void {
            const list = events[event.type];
            if (!list) return;
            for (const cb of list) {
                cb(event as unknown);
            }
        },
        on<T extends keyof ScreenStreamEventMap>(
            id: T,
            callback: (event: ScreenStreamEventMap[T]) => void
        ): void {
            let list = events[id];
            if (!list) events[id] = list = [];
            list.push(callback as unknown as (event: unknown) => void);
        },
        async stop(): Promise<void> {
            await ipc.invoke("screenStream:stop", id);
        }
    };
}

export function createScreenManager(ipc: IpcRenderer): ScreenManager {
    const streams: Record<number, PreloadScreenStream> = {};
    function getOrCreate(id: number): ScreenStream {
        let stream = streams[id];
        if (!stream) {
            stream = createScreenStream(ipc, id);
            streams[id] = stream;
        }

        // Copy to hide internals
        return Object.freeze({
            getDevice(): Promise<Device> {
                return stream.getDevice();
            },
            on<T extends keyof ScreenStreamEventMap>(id: T, callback: (event: ScreenStreamEventMap[T]) => void): void {
                stream.on(id, callback);
            },
            stop(): Promise<void> {
                return stream.stop();
            }
        });
    }

    ipc.on("screenStream:log", (_, id: number, channel: "stdout" | "stderr", message: string) => {
        const stream = streams[id];
        if (!stream) return;
        stream.fire({
            type: "log",
            channel,
            message
        });
    });

    ipc.on("screenStream:end", (_, id: number, code: number | null) => {
        const stream = streams[id];
        if (!stream) return;
        delete streams[id];
        stream.fire({
            type: "end",
            code
        });
    });

    return Object.freeze({
        async getActiveStream(): Promise<ScreenStream | null> {
            const id: number | null = await ipc.invoke("screen:getActiveStream");
            if (typeof id !== "number") return null;
            return getOrCreate(id);
        },
        async startStream(device: Device, options?: ScreenStreamOptions): Promise<ScreenStream> {
            const id: number = await ipc.invoke("screen:startStream", device, options);
            return getOrCreate(id);
        }
    });
}
