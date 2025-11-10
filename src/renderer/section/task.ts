import {getSection, setActiveSection} from "../navigation";
import assets from "../assets";

export type TaskOptions = {
    pendingText: string,
    failText: string,
    successText: string,
    continueText: string,
    retryText: string
};

const DefaultTaskOptions: TaskOptions = {
    pendingText: "Executing task",
    failText: "Task failed",
    successText: "Task succeeded",
    continueText: "Continue",
    retryText: "Retry"
};

export function runTask<T>(
    executor: () => T | Promise<T>,
    options?: Partial<TaskOptions>
): Promise<T> {
    const container = getSection("task");
    const title = container.querySelector<HTMLElement>(`[data-role="title"]`);
    const icon = container.querySelector<HTMLImageElement>(`[data-role="icon"]`);
    const action = container.querySelector<HTMLButtonElement>(`[data-role="action"]`);
    const {
        pendingText,
        failText,
        successText,
        continueText,
        retryText
    } = {
        ...DefaultTaskOptions,
        ...(options || {})
    };
    const abort = new AbortController();
    let clickAction: "none" | "retry" | "resolve" = "none";
    let value: T;
    let resolve: (value: T) => void;

    //

    function succeed() {
        title.innerText = successText;
        icon.src = "";
        action.innerText = continueText;
        action.disabled = false;
        clickAction = "resolve";
    }

    function fail() {
        title.innerText = failText;
        icon.src = "";
        action.innerText = retryText;
        action.disabled = false;
        clickAction = "retry";
    }

    function start() {
        title.innerText = pendingText;
        icon.src = assets.loading;
        action.innerText = continueText;
        action.disabled = true;
        clickAction = "none";

        (async () => {
            return executor();
        })().then((t) => {
            value = t;
            succeed();
        }).catch((e) => {
            console.error(e);
            fail();
        });
    }

    action.addEventListener("click", () => {
        switch (clickAction) {
            case "retry":
                start();
                break;
            case "resolve":
                abort.abort();
                resolve(value);
                break;
        }
    }, { signal: abort.signal });
    start();
    setActiveSection("task");

    return new Promise<T>((res) => {
        resolve = res;
    });
}
