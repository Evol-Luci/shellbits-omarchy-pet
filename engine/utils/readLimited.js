/** The pieces of a reply, stopping with an error once it is bigger than it should be. */
export async function* limitedChunks(response, maxBytes) {
    if (!response.body)
        return;
    const reader = response.body.getReader();
    let total = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done)
                return;
            total += value.byteLength;
            if (total > maxBytes)
                throw new Error(`Reply is over ${maxBytes} bytes`);
            yield value;
        }
    }
    finally {
        // Also closes the connection when the rest is not wanted
        await reader.cancel().catch(() => { });
    }
}
/** The whole reply as text, or an error once it is over the limit. */
export async function readLimited(response, maxBytes) {
    const decoder = new TextDecoder();
    let text = '';
    for await (const chunk of limitedChunks(response, maxBytes))
        text += decoder.decode(chunk, { stream: true });
    return text + decoder.decode();
}
