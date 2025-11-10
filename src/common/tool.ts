
export type ToolPaths = {
    readonly adb: string,
    readonly scrcpy: string,
    readonly scrcpyServer: string
}

export type ToolManager = {

    getVersion(): Promise<string | null>;

    getLatestVersion(): Promise<string>;

    setVersion(version: string): Promise<void>;

    getLocation(): Promise<string>;

    getPaths(): Promise<ToolPaths>;

    isInstalled(): Promise<boolean>;

    install(): Promise<void>;

    uninstall(): Promise<void>;

};
