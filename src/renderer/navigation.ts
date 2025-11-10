
export function getSection(id: string): HTMLElement {
    const el = document.querySelector<HTMLElement>(`[data-section="${id}"]`);
    if (!el) throw new Error(`No such section: ${id}`);
    return el;
}

export function setActiveSection(id: string): void {
    const all = document.querySelectorAll(`[data-section]`);
    let next: Element;

    for (let i = 0; i < all.length; i++) {
        next = all.item(i);
        if (id === next.getAttribute("data-section")) {
            next.setAttribute("data-active", "");
        } else {
            next.removeAttribute("data-active");
        }
    }
}
