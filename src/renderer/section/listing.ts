import {Device} from "../../common/device";
import {ScreenStreamOptions} from "../../common/screen";
import {enterLogSection} from "./log";
import assets from "../assets";

//

type ConfigElements = {
    network: HTMLButtonElement,
    stream: HTMLButtonElement,
    noAudio: HTMLInputElement,
    fullscreen: HTMLInputElement,
    crop: HTMLInputElement
};

const ConfigElementKeys: (keyof ConfigElements)[] = [
    "network",
    "stream",
    "noAudio",
    "fullscreen",
    "crop"
];

function findConfigElements(container: HTMLElement): ConfigElements {
    const ret: Record<string, Element> = {};
    for (const key of ConfigElementKeys) {
        const query = container.querySelector(`[data-role="${key}"]`);
        if (!query) throw new Error(`Required element "${key}" not found`);
        ret[key] = query;
    }
    return ret as unknown as ConfigElements;
}

class Config {

    private readonly container: HTMLElement;
    private readonly elements: ConfigElements;
    private device: Device | null;

    constructor(container: HTMLElement) {
        this.container = container;
        this.elements = findConfigElements(container);
        this.elements.network.addEventListener("click", () => this.onClickNetwork());
        this.elements.stream.addEventListener("click", () => this.onClickStream());
        this.elements.noAudio.addEventListener("change", () => this.onChange());
        this.elements.fullscreen.addEventListener("change", () => this.onChange());
        this.elements.crop.addEventListener("change", () => this.onChange());
        this.setDevice(null);
    }

    //

    onClickNetwork(): void {
        const { device } = this;
        if (!device) return;
        if (device.type === "usb") {
            window.device.activateTcpip(device)
                .catch(console.log);
        } else if (device.type === "tcpip") {
            window.device.disconnectTcpip(device)
                .catch(console.log);
        }
    }

    onClickStream(): void {
        const { device } = this;
        if (!device) return;

        const options: ScreenStreamOptions = {};
        options.audioDisabled = this.elements.noAudio.checked;
        options.windowFullscreen = this.elements.fullscreen.checked;
        const crop = this.elements.crop.value;
        if (crop && crop.length !== 0) options.videoCrop = crop;

        window.screens.startStream(device, options)
            .then(enterLogSection)
            .catch(console.error);
    }

    onChange(): void {
        const data = window.localStorage.getItem("deviceConfig");
        const info: Record<string, ScreenStreamOptions> = data ? JSON.parse(data) : {};
        info[this.device.id] = this.getOptions();
        window.localStorage.setItem("deviceConfig", JSON.stringify(info));
    }

    setDevice(device: Device | null) {
        this.device = device;
        if (device) {
            const data = window.localStorage.getItem("deviceConfig");
            if (data) {
                const info: Record<string, ScreenStreamOptions> = JSON.parse(data);
                const options = info[device.id];
                if (options) this.setOptions(options);
            }

            if (device.type === "usb") {
                this.elements.network.innerText = "Connect over LAN";
            } else {
                this.elements.network.innerText = "Disconnect";
            }
            this.container.style.removeProperty("display");
        } else {
            this.container.style.display = "none";
        }
    }

    private getOptions(): ScreenStreamOptions {
        const options: ScreenStreamOptions = {};
        options.audioDisabled = this.elements.noAudio.checked;
        options.windowFullscreen = this.elements.fullscreen.checked;

        const crop = this.elements.crop.value;
        if (crop && crop.length !== 0) options.videoCrop = crop;

        return options;
    }

    private setOptions(options: ScreenStreamOptions): void {
        this.elements.noAudio.checked = !!options.audioDisabled;
        this.elements.fullscreen.checked = !!options.windowFullscreen;
        const crop = options.videoCrop;
        this.elements.crop.value = (crop && crop.length !== 0) ?
            crop : "";
    }

}

class Entries {

    private readonly container: HTMLElement;
    private readonly config: Config;
    private readonly status: HTMLElement;
    private readonly template: HTMLElement;
    private readonly elements: Record<string, HTMLElement>;
    private selection: string | null;

    constructor(container: HTMLElement, config: Config) {
        const status = container.querySelector<HTMLElement>(`[data-role="status"]`);
        if (!status) throw new Error("Missing status element");
        const template = container.querySelector<HTMLElement>(`[data-template]`);
        if (!template) throw new Error("Missing template");

        this.container = container;
        this.config = config;
        this.status = status;
        this.template = template;
        this.elements = {};
        this.selection = null;
    }

    //

    update(devices: Device[]): void {
        const length = devices.length;
        this.status.innerText = (length === 1) ?
            `1 device found` :
            `${length} devices found`;

        const toClear = new Set<string>(Object.keys(this.elements));
        for (const device of devices) {
            let element: HTMLElement;
            if (toClear.delete(device.id)) {
                element = this.elements[device.id];
            } else {
                element = this.createElement(device);
                this.elements[device.id] = element;
            }
            this.updateElement(device, element);
        }

        for (const key of toClear) {
            if (key === this.selection) {
                this.selection = null;
                this.config.setDevice(null);
            }
            const element = this.elements[key];
            if (!element) continue;
            delete this.elements[key];
            element.remove();
        }
    }

    private createElement(device: Device): HTMLElement {
        const ret = this.template.cloneNode(true) as HTMLElement;
        ret.removeAttribute("data-template");
        ret.setAttribute("data-device", device.id);
        ret.addEventListener("click", () => {
            this.clickElement(device, ret);
        });
        this.container.appendChild(ret);
        return ret;
    }

    private updateElement(device: Device, element: HTMLElement): void {
        const name = element.querySelector<HTMLElement>(`[data-role="name"]`);
        if (!name) return;
        const id = element.querySelector<HTMLElement>(`[data-role="id"]`);
        if (!id) return;
        const icon = element.querySelector<HTMLImageElement>(`[data-role="icon"]`);
        if (!icon) return;

        name.innerText = device.name;
        id.innerText = device.id;

        if (device.type === "usb") {
            icon.src = assets.usb;
            icon.alt = "USB";
        } else {
            icon.src = assets.wifi;
            icon.alt = "TCPIP";
        }
    }

    private clickElement(device: Device, element: HTMLElement): void {
        const id = device.id;
        if (id === this.selection) {
            this.selection = null;
            element.removeAttribute("data-selected");
            this.config.setDevice(null);
        } else {
            if (this.selection) {
                const old = this.container.querySelector(`[data-device="${this.selection}"]`);
                if (old) old.removeAttribute("data-selected");
            }
            this.selection = id;
            element.setAttribute("data-selected", "");
            this.config.setDevice(device);
        }
    }

}

function updateLoop(entries: Entries) {
    let running = false;

    async function frame() {
        const devices = await window.device.getDevices();
        entries.update(devices);
    }

    function dispatch() {
        if (running) return;
        running = true;
        frame().then(() => {
            running = false;
        }).catch((e) => {
            console.error(e);
            running = false;
        });
    }

    dispatch();
    setInterval(dispatch, 200);
}

export function setupListingSection() {
    const section = document.querySelector<HTMLElement>(`[data-section="listing"]`);
    if (!section) return;
    const entriesContainer = section.querySelector<HTMLElement>(`[data-role="entries"]`);
    if (!entriesContainer) return;
    const configContainer = section.querySelector<HTMLElement>(`[data-role="config"]`);
    if (!configContainer) return;

    const config = new Config(configContainer);
    const entries = new Entries(entriesContainer, config);
    updateLoop(entries);
}
