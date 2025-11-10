import * as path from "node:path";
import { createWriteStream } from "node:fs";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import stream from "node:stream";
import streamWeb from "node:stream/web";
import { pipeline } from "node:stream/promises";
import * as tar from "tar-stream";
import gunzip from "gunzip-maybe";
import { unzip } from "unzipit";
import { Octokit } from "@octokit/core";
import { restEndpointMethods } from "@octokit/plugin-rest-endpoint-methods";
import { IpcMain } from "electron";
import { ToolManager, ToolPaths } from "../common/tool";

//

const [ target, extension ] = (() => {
    let ret: string = os.platform();
    let extension = "";
    if (ret === "win32") {
        extension = ".exe";
        if (os.arch() === "x64") ret = "win64";
    } else {
        if (ret === "darwin") ret = "macos";
        let arch: string = os.arch();
        if (arch === "x64") {
            arch = "x86_64";
        } else if (arch == "arm64") {
            arch = "aarch64";
        }
        ret += `-${arch}`;
    }
    return [
        `scrcpy-${ret}`,
        extension
    ];
})();

const repo = Object.freeze({
    owner: "Genymobile",
    repo: "scrcpy"
});

const octo = ((Octokit) => {
    return new Octokit({
        userAgent: "scrcpui"
    });
})(
    Octokit.plugin(restEndpointMethods)
);

async function exists(path: string): Promise<boolean> {
    try {
        await fs.access(path, fs.constants.F_OK);
        return true;
    } catch (ignored) { /* empty */ }
    return false;
}

type ToolProps = {
    readonly version: string;
    readonly binDir: string;
    installed: boolean;
}

//

export class MainToolManager implements ToolManager {

    private readonly rootDir: string;
    private props: ToolProps | null;

    constructor(rootDir: string) {
        this.rootDir = rootDir;
        this.props = null;
    }

    //

    private async computeProps(version?: string): Promise<ToolProps | null> {
        const value: ToolProps | null = this.props;
        const versionFile = path.join(this.rootDir, ".version");

        if (!version) {
            if (value) return value;
            if (await exists(versionFile)) {
                version = await fs.readFile(versionFile, { encoding: "utf-8" });
            } else {
                return null;
            }
        } else {
            if (value && version === value.version) return value;
            await fs.mkdir(this.rootDir, { recursive: true });
            await fs.writeFile(versionFile, version, { encoding: "utf-8" });
        }

        const binDir = path.join(this.rootDir, version);
        const newProps: ToolProps = {
            version,
            binDir,
            installed: await exists(binDir)
        };

        this.props = newProps;
        return newProps;
    }

    async getVersion(): Promise<string | null> {
        const props = await this.computeProps();
        if (props) return props.version;
        return null;
    }

    async getLatestVersion(): Promise<string> {
        const { data } = await octo.rest.repos.listReleases({
            ...repo,
            per_page: 100
        });

        let selection: { tag: string, time: number } | null = null;
        for (const entry of data) {
            if (entry.prerelease) continue;
            const time = (new Date(entry.published_at)).getTime();
            if (selection && selection.time > time) continue;
            const tag = entry.tag_name;
            if (!tag.startsWith("v")) continue;
            selection = {
                tag: entry.tag_name,
                time
            };
        }

        if (!selection) throw new Error("No valid version found");
        return selection.tag.substring(1);
    }

    async setVersion(version: string): Promise<void> {
        await this.computeProps(version);
    }

    async getLocation(): Promise<string> {
        const props = await this.computeProps();
        if (!props || !props.installed) throw new Error("Tool is not installed");
        return props.binDir;
    }

    async getPaths(): Promise<ToolPaths> {
        const location = await this.getLocation();
        const adb = path.join(location, `adb${extension}`);
        const scrcpy = path.join(location, `scrcpy${extension}`);
        const scrcpyServer = path.join(location, `scrcpy-server`);

        const valid = await exists(adb) &&
            await exists(scrcpy);

        if (!valid) {
            throw new Error("Expectation failed");
        }

        return { adb, scrcpy, scrcpyServer };
    }

    async isInstalled(): Promise<boolean> {
        const props = await this.computeProps();
        return props && props.installed;
    }

    async install(): Promise<void> {
        const props = await this.computeProps();
        if (!props) throw new Error("Cannot install (version unset)");
        if (props.installed) return;

        const { version, binDir } = props;
        const { data } = await octo.rest.repos.getReleaseByTag({
            ...repo,
            tag: `v${version}`
        });

        let url: string | null = null;
        for (const asset of data.assets) {
            if (!asset.name.startsWith(target)) continue;
            url = asset.browser_download_url;
            break;
        }
        if (!url) {
            throw new Error(`Cannot install (no download found for version ${version} and target ${target})`);
        }

        let ok = false;
        await fs.mkdir(binDir, { recursive: true });
        try {
            await this.download(url, binDir);
            await this.makeExecutable(binDir);
            ok = true;
        } finally {
            if (ok) {
                props.installed = true;
            } else {
                await fs.rm(binDir, { force: true, recursive: true });
            }
        }
    }

    async uninstall(): Promise<void> {
        const props = await this.computeProps();
        if (!props) throw new Error("Cannot uninstall (version unset)");
        if (!props.installed) return;
        props.installed = false;

        const { binDir } = props;
        await fs.rm(
            binDir,
            {
                recursive: true,
                force: true
            }
        );
    }

    setupMessaging(ipc: IpcMain) {
        ipc.handle("tool:getVersion", () => this.getVersion());
        ipc.handle("tool:getLatestVersion", () => this.getLatestVersion());
        ipc.handle("tool:setVersion", (_, arg) => this.setVersion(`${arg}`));
        ipc.handle("tool:getLocation", () => this.getLocation());
        ipc.handle("tool:getPaths", () => this.getPaths());
        ipc.handle("tool:isInstalled", () => this.isInstalled());
        ipc.handle("tool:install", () => this.install());
        ipc.handle("tool:uninstall", () => this.uninstall());
    }

    private async download(url: string, dest: string): Promise<void> {
        if (url.endsWith(".zip")) {
            await this.downloadZip(url, dest);
        } else if (url.endsWith(".tar.gz")) {
            await this.downloadTar(url, dest);
        }
    }

    private async downloadTar(url: string, dest: string): Promise<void> {
        const extract = tar.extract();

        extract.on("entry", (header, stream, next) => {
            stream.on("end", () => {
                next();
            });

            let name = header.name;
            const idx = name.indexOf('/');
            if (header.type !== "file" || idx === -1 || idx === name.length - 1) {
                stream.resume();
                return;
            } else {
                name = name.substring(idx + 1);
            }

            const file = path.join(dest, name);
            const parent = path.dirname(file);
            fs.mkdir(parent, { recursive: true }).then(() => {
                const to = createWriteStream(file);
                stream.pipe(to);
            }).catch((e) => {
                next(e);
            })
        });

        const source = (await fetch(url)).body;
        await pipeline(
            stream.Readable.fromWeb(source as unknown as streamWeb.ReadableStream),
            gunzip(),
            extract
        );
    }

    private async downloadZip(url: string, dest: string): Promise<void> {
        const { entries } = await unzip(url);
        for (const name of Object.keys(entries)) {
            const entry = entries[name];
            if (entry.isDirectory) continue;

            const idx = name.indexOf("/");
            if (idx === -1 || idx === name.length - 1) continue;
            const rel = path.join(dest, name.substring(idx + 1));

            const blob = await entry.blob();
            await pipeline(
                stream.Readable.fromWeb(blob.stream() as unknown as streamWeb.ReadableStream),
                createWriteStream(rel)
            );
        }
    }

    private async makeExecutable(dir: string): Promise<void> {
        if (os.platform() === "win32") return;
        for (const name of [ "scrcpy", "adb" ]) {
            const full = path.join(dir, name);
            await fs.chmod(full, 0o755);
        }
    }

}
