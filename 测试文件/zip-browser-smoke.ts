import { createVideoZipSink } from '../src/utils/videoZipWriter'
import { BlobReader, ZipReader, BlobWriter } from '@zip.js/zip.js'
const result = document.querySelector('#result')!
async function run(count: number, size: number) {
    document.querySelectorAll('button').forEach(b => b.disabled = true)
    let root: any, fileName: string | undefined
    const started = performance.now()
    try {
        root = await (navigator.storage as any).getDirectory()
        fileName = `codex-zip-smoke-${Date.now()}.zip`
        const handle = await root.getFileHandle(fileName, { create: true })
        const stream = await handle.createWritable()
        const sink = createVideoZipSink(stream)
        const payload = new Blob([new Uint8Array(size)])
        try {
            for (let i = 0; i < count; i++) {
                await sink.add(`fixture-${i + 1}.mp4`, payload)
                result.textContent = `已写入 ${i + 1}/${count} 条；累计媒体 ${((i + 1) * size / 1e9).toFixed(2)} GB`
            }
            await sink.close()
        } catch (e) { await sink.abort(); throw e }
        const file = await handle.getFile()
        const reader = new ZipReader(new BlobReader(file), { useWebWorkers: false })
        const entries = await reader.getEntries()
        if (entries.length !== count || entries.some(e => e.uncompressedSize !== size)) throw new Error('ZIP条目/长度不一致')
        for (const entry of [entries[0], entries[entries.length - 1]]) {
            const data = await entry.getData(new BlobWriter(), { checkSignature: true, useWebWorkers: false })
            if (data.size !== size) throw new Error('解压长度不一致')
        }
        await reader.close()
        result.textContent = JSON.stringify({ passed: true, entries: entries.length, zipBytes: file.size, mediaBytes: count * size, firstAndLastCRC: 'passed', seconds: ((performance.now() - started) / 1000).toFixed(1) }, null, 2)
    } catch (e: any) { result.textContent = `失败：${e.message}` }
    finally {
        if (root && fileName) await root.removeEntry(fileName).catch(() => undefined)
        result.textContent += '\n测试临时文件已请求清理。'
        document.querySelectorAll('button').forEach(b => b.disabled = false)
    }
}
;(document.querySelector('#small') as HTMLElement).onclick = () => run(2, 1024 * 1024)
;(document.querySelector('#large') as HTMLElement).onclick = () => run(50, 43_647_313)
