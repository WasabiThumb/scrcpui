import './renderer/main.css';
import {runTask} from "./renderer/section/task";
import {setActiveSection} from "./renderer/navigation";
import {setupListingSection} from "./renderer/section/listing";
import {enterLogSection} from "./renderer/section/log";

//

async function ready() {
    await window.device.startDaemon();
    setupListingSection();
    setActiveSection("listing");
}

(async () => {
    if (await window.tool.isInstalled()) {
        await ready();
        return;
    }

    await runTask(async () => {
        const latestVersion = await window.tool.getLatestVersion();
        await window.tool.setVersion(latestVersion);
        await window.tool.install();
    }, {
        pendingText: "Installing scrcpy",
        failText: "Installation failed",
        successText: "Installed successfully"
    });

    await ready();
})().catch(console.error);

