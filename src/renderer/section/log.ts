import {getSection, setActiveSection} from "../navigation";
import {ScreenStream} from "../../common/screen";

function setup(stream: ScreenStream, content: HTMLElement, terminate: HTMLButtonElement) {
    const abort = new AbortController();
    let running = true;

    function end() {
        if (abort.signal.aborted) return;
        abort.abort();
        (async () => {
            if (running) await stream.stop();
        })().then(() => {
            setActiveSection("listing");
        }).catch(console.error);
    }

    function push(text: string, color: string): void {
        const span = document.createElement("span");
        span.style.display = "block";
        span.style.color = color;
        span.innerText = text;
        content.appendChild(span);
    }

    if (stream) {
        stream.on("end", (event) => {
            const { code } = event;
            if (code !== null) {
                push(`scrcpy exited with status code ${code}`, `#888`);
            } else {
                push(`scrcpy disconnected`, `#888`);
            }

            running = false;
            terminate.innerText = "Return";
        });
        stream.on("log", (event) => {
            const { channel, message } = event;
            push(
                message,
                channel === "stderr" ? "#ff0" : "#fff"
            );
        });
    }

    terminate.innerText = "Terminate";
    terminate.addEventListener("click", end, { signal: abort.signal });
}

export function enterLogSection(stream: ScreenStream) {
    const section = getSection("log");
    const content = section.querySelector<HTMLElement>(`[data-role="content"]`);
    const terminate = section.querySelector<HTMLButtonElement>(`[data-role="terminate"]`);
    if (!content || !terminate) throw new Error("Missing required elements");

    content.innerHTML = "";
    setup(stream, content, terminate);
    setActiveSection("log");
}
