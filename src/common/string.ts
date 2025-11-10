
export class StringBuilder {

    private readonly _initialCapacity: number;
    private _capacity: number;
    private _length: number;
    private _buffer: Uint16Array;

    constructor(initialCapacity = 16) {
        initialCapacity = Math.trunc(initialCapacity || 0);
        if (initialCapacity < 1) throw new Error(`Initial capacity must be at least 1 (got ${initialCapacity})`);

        this._initialCapacity = initialCapacity;
        this.clear();
    }

    //

    get length(): number {
        return this._length;
    }

    clear(): void {
        this._capacity = this._initialCapacity;
        this._length = 0;
        this._buffer = new Uint16Array(this._initialCapacity);
    }

    append(text: string): void {
        const { length } = text;
        this.ensureCapacity(length);
        for (let i = 0; i < length; i++) {
            this._buffer[this._length++] = text.charCodeAt(i);
        }
    }

    toString(): string {
        let ret = "";
        const codeBufSize = Math.min(this._length, 255);
        const codeBuf: number[] = new Array(codeBufSize);
        let codeBufHead = 0;
        let head = 0;
        let code: number;

        while (head < this._length) {
            code = this._buffer[head++];

            // Surrogate pairs
            if (code >= 0xD800 && code <= 0xDFFF && head < this._length) {
                const lo = this._buffer[head++];
                code = ((code - 0xD800) << 10) + lo + 0x2400;
            }

            codeBuf[codeBufHead++] = code;
            if (codeBufHead === codeBufSize) {
                ret += String.fromCodePoint.apply(null, codeBuf);
                codeBufHead = 0;
            }
        }

        if (codeBufHead !== 0) {
            codeBuf.length = codeBufHead;
            ret += String.fromCodePoint.apply(null, codeBuf);
        }

        return ret;
    }

    private ensureCapacity(additional: number): void {
        const end = this._length + additional;
        let nc: number = this._capacity;

        if (end <= nc) return;
        do {
            if (nc === 0x3FFFFFFF) throw new Error("Buffer is too large");
            if (nc >=  0x20000000) {
                nc = 0x3FFFFFFF;
            } else {
                nc <<= 1;
            }
        } while (end > nc);
        this.setCapacity(nc);
    }

    private setCapacity(capacity: number): void {
        let buf: ArrayBuffer = this._buffer.buffer;
        if ("transfer" in buf) {
            buf = (buf as unknown as { transfer(n: number): ArrayBuffer }).transfer(capacity << 1);
            this._buffer = new Uint16Array(buf);
        } else {
            const cpy = new Uint16Array(capacity);
            cpy.set(this._buffer, 0);
            this._buffer = cpy;
        }
        this._capacity = capacity;
    }

}
