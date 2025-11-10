
type Source = {
    mime: string,
    data: string
};

type Sources<K extends string> = {
    [key in K]: Source
};

type Assets<K extends string> = {
    readonly [key in K]: string
};

const decodeBase64: ((base64: string) => ArrayBuffer) = (() => {
    if ("fromBase64" in Uint8Array) {
        return ((base64: string) => {
           const u8 = (Uint8Array as unknown as { fromBase64(s: string): Uint8Array }).fromBase64(base64);
           return u8.buffer;
        });
    } else {
        return ((base64: string) => {
            const bs = atob(base64);
            const bytes = new Uint8Array(bs.length);
            for (let i = 0; i < bs.length; i++) bytes[i] = bs.charCodeAt(i);
            return bytes.buffer;
        });
    }
})();

function svg(data: string): Source {
    return {
        mime: "image/svg+xml",
        data
    };
}

function declareAssets<K extends string>(sources: Sources<K>): Assets<K> {
    const ret: Record<string, string> = {};
    for (const key of Object.keys(sources)) {
        const { mime, data } = sources[key as K];
        const buf = decodeBase64(data);
        const blob = new Blob(
            [ buf ],
            { type: mime }
        );
        ret[key] = URL.createObjectURL(blob);
    }
    return Object.freeze(ret) as Assets<K>;
}

//

const assets = declareAssets({
    "loading": svg(`PHN2ZyB3aWR0aD0iMzYiIGhlaWdodD0iMzYiIHN0cm9rZT0iI2ZmZiIgdmlld0JveD0iMCAwIDI0IDI0IiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxzdHlsZT4uc3Bpbm5lcl9RUEI5e3RyYW5zZm9ybS1vcmlnaW46Y2VudGVyO2FuaW1hdGlvbjpzcGlubmVyXzROMUMgMnMgbGluZWFyIGluZmluaXRlfS5zcGlubmVyX1FQQjkgY2lyY2xle3N0cm9rZS1saW5lY2FwOnJvdW5kO2FuaW1hdGlvbjpzcGlubmVyX01YM1AgMS41cyBlYXNlLWluLW91dCBpbmZpbml0ZX1Aa2V5ZnJhbWVzIHNwaW5uZXJfNE4xQ3sxMDAle3RyYW5zZm9ybTpyb3RhdGUoMzYwZGVnKX19QGtleWZyYW1lcyBzcGlubmVyX01YM1B7MCV7c3Ryb2tlLWRhc2hhcnJheTowIDE1MDtzdHJva2UtZGFzaG9mZnNldDowfTQ3LjUle3N0cm9rZS1kYXNoYXJyYXk6NDIgMTUwO3N0cm9rZS1kYXNob2Zmc2V0Oi0xNn05NSUsMTAwJXtzdHJva2UtZGFzaGFycmF5OjQyIDE1MDtzdHJva2UtZGFzaG9mZnNldDotNTl9fTwvc3R5bGU+PGcgY2xhc3M9InNwaW5uZXJfUVBCOSI+PGNpcmNsZSBjeD0iMTIiIGN5PSIxMiIgcj0iOS41IiBmaWxsPSJub25lIiBzdHJva2Utd2lkdGg9IjMiLz48L2c+PC9zdmc+`),
    "usb":     svg(`PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB3aWR0aD0iMjIiIGhlaWdodD0iMjIiIHZlcnNpb249IjEuMSIgdmlld0JveD0iMCAwIDIyIDIyIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgogPHBhdGggZD0ibTExIDAgMyA1aC0ydjcuMzgxbDMtMS40OTktMWUtMyAtMC44ODJoLTAuOTk5di00aDR2NGgtMS4wMDFsMWUtMyAyLjExOC01IDIuNXYxLjU1M2MxLjE2NiAwLjQxMiAyIDEuNTIzIDIgMi44MjkgMCAxLjY1Ny0xLjM0MyAzLTMgM3MtMy0xLjM0My0zLTNjMC0xLjE4NyAwLjY5LTIuMjEzIDEuNjktMi43bC00LjY5LTMuMy0xZS0zIC0yLjI2OGMtMC41OTctMC4zNDYtMC45OTktMC45OTItMC45OTktMS43MzIgMC0xLjEwNSAwLjg5NS0yIDItMnMyIDAuODk1IDIgMmMwIDAuNzQtMC40MDIgMS4zODctMSAxLjczMnYxLjI2OGwzIDIuMDg2di05LjA4NmgtMnoiIGZpbGw9IiNmZmYiLz4KPC9zdmc+Cg==`),
    "wifi":    svg(`PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0iVVRGLTgiPz4KPHN2ZyB3aWR0aD0iNDQ4IiBoZWlnaHQ9IjQ0OCIgdmVyc2lvbj0iMS4xIiB2aWV3Qm94PSIwIDAgNDQ4IDQ0OCIgeG1sOnNwYWNlPSJwcmVzZXJ2ZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSIjZmZmIj48cGF0aCBkPSJtMzY1LjQgMjI0LjRjLTM4LjgtMzUuMS04OC45LTU0LjQtMTQxLjEtNTQuNGgtOC45bC0wLjEgMC4yYy00OS4yIDItOTYgMjEuMS0xMzIuNiA1NC4ybC0xMC41IDkuNSAxMC4xIDEwIDMyLjcgMzIuNCA5LjEgOSA5LjYtOC40YzI1LjMtMjIuMiA1Ny40LTM0LjUgOTAuMy0zNC41IDMzLjEgMCA2NS4yIDEyLjMgOTAuNSAzNC41bDkuNiA4LjQgOS4xLTkgMzIuNy0zMi40IDEwLjEtMTB6Ii8+PHBhdGggZD0ibTIyNC4yIDM4NCA5LjYtOS41IDUyLjgtNTIuMiAxMC42LTEwLjUtMTEuNi05LjVjLTE1LjQtMTEuNC0zMi40LTIwLTYxLjUtMjAtMjkgMC00NC45IDkuNC02MS41IDIwbC0xMS41IDkuNSAxMC42IDEwLjUgNTIuOCA1Mi4yeiIvPjxwYXRoIGQ9Im0yMjQuMSA2NGMtNzkuOSAwLTE1NS43IDI5LjktMjEzLjkgODQuMWwtMTAuMiA5LjUgOS45IDkuOCAzMi4zIDMyIDkuMyA5LjIgOS42LTguOGM0NC41LTQwLjkgMTAyLjMtNjMuNSAxNjIuOC02My41czExOC40IDIyLjYgMTYyLjggNjMuNWw5LjYgOC44IDkuMy05LjIgMzIuMy0zMiA5LjktOS44LTEwLjItOS41Yy01OC01NC4yLTEzMy45LTg0LjEtMjEzLjUtODQuMXoiLz48L2c+PC9zdmc+Cg==`),
});

export default assets;
