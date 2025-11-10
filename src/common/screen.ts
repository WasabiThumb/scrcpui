import {Device} from "./device";

//

export type ScreenStreamOptions = {
    /** Default is 128Kbps (128000) */
    audioBitRate?: number,

    /** Default is 0 */
    audioBuffer?: number,

    /** Default is opus */
    audioCodec?: "opus" | "aac" | "flac" | "raw",

    /** Default is false */
    audioDisabled?: boolean,

    /** Default is 8 Mbps (8000000) */
    videoBitRate?: number,

    /** Default is 0 */
    videoBuffer?: number,

    /** Default is h264 */
    videoCodec?: "h264" | "h265" | "av1",

    /** Default is none */
    videoCrop?: string,

    /** Default is none */
    videoMaxFramerate?: number,

    /** Default is false */
    windowDisableScreensaver?: boolean,

    /** Default is false */
    windowFullscreen?: boolean
};

export type ScreenStreamLogEvent = {
    readonly type: "log",
    readonly channel: "stdout" | "stderr",
    readonly message: string;
};

export type ScreenStreamEndEvent = {
    readonly type: "end",
    readonly code: number | null;
};

export type ScreenStreamEvent = ScreenStreamLogEvent |
    ScreenStreamEndEvent;

export type ScreenStreamEventMap = {
    [K in ScreenStreamEvent["type"]]: Extract<ScreenStreamEvent, { type: K }>
};

export type ScreenStream = {

    getDevice(): Promise<Device>;

    on<T extends keyof ScreenStreamEventMap>(id: T, callback: (event: ScreenStreamEventMap[T]) => void): void;

    stop(): Promise<void>;

};

export type ScreenManager = {

    getActiveStream(): Promise<ScreenStream | null>;

    startStream(device: Device, options?: ScreenStreamOptions): Promise<ScreenStream>;

};
