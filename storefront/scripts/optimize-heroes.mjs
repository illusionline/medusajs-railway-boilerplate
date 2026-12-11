import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const STOREFRONT_ROOT = path.resolve(__dirname, "..")
const HERO_DIR = path.join(STOREFRONT_ROOT, "public", "images", "hero")
const MANIFEST_PATH = path.join(STOREFRONT_ROOT, "src", "lib", "hero-manifest.json")

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|webp|avif)$/i
const MAX_WIDTH = 2880
const MAX_HEIGHT = 1440

function sha256Hex(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex")
}

function readExistingManifest() {
  try {
    if (!fs.existsSync(MANIFEST_PATH)) {
      return { raw: "", map: new Map() }
    }
    const raw = fs.readFileSync(MANIFEST_PATH, "utf8")
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return { raw, map: new Map() }
    }
    const map = new Map()
    for (const item of parsed) {
      if (item && typeof item.filename === "string") {
        map.set(item.filename, item)
      }
    }
    return { raw, map }
  } catch {
    return { raw: "", map: new Map() }
  }
}

async function generateTonalBlurDataURL(webpBuffer, width, height) {
  const isPortrait = height > width
  const blurWidth = isPortrait ? 16 : 32
  const blurHeight = isPortrait ? 20 : 16

  const tinyWebp = await sharp(webpBuffer)
    .resize(blurWidth, blurHeight, {
      fit: "cover",
      position: "centre",
      kernel: sharp.kernel.lanczos3,
    })
    .blur(1.1)
    .toColorspace("srgb")
    .webp({
      quality: 32,
      effort: 6,
      smartSubsample: true,
    })
    .toBuffer()

  return `data:image/webp;base64,${tinyWebp.toString("base64")}`
}

async function encodeVisualLosslessWebp(inputBuffer) {
  return sharp(inputBuffer)
    .rotate()
    .resize({
      width: MAX_WIDTH,
      height: MAX_HEIGHT,
      fit: "inside",
      withoutEnlargement: true,
      kernel: sharp.kernel.lanczos3,
    })
    .toColorspace("srgb")
    .webp({
      quality: 92,
      preset: "photo",
      effort: 6,
      smartSubsample: true,
    })
    .toBuffer({ resolveWithObject: true })
}

function writeManifestIfChanged(entries, previousRaw) {
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true })
  const serialized = `${JSON.stringify(entries, null, 2)}\n`
  if (serialized !== previousRaw) {
    fs.writeFileSync(MANIFEST_PATH, serialized, "utf8")
    console.log(
      `[optimize-heroes] Wrote manifest (${entries.length} asset${
        entries.length === 1 ? "" : "s"
      }) -> src/lib/hero-manifest.json`
    )
  } else {
    console.log("[optimize-heroes] Manifest unchanged (idempotent).")
  }
}

async function main() {
  const { raw: previousManifestRaw, map: existingByFilename } =
    readExistingManifest()

  if (!fs.existsSync(HERO_DIR)) {
    writeManifestIfChanged([], previousManifestRaw)
    return
  }

  const dirEntries = fs.readdirSync(HERO_DIR)
  const groupsByStem = new Map()

  for (const name of dirEntries) {
    if (!name || name.startsWith(".")) continue
    const lower = name.toLowerCase()
    if (lower === "readme.md" || lower === "hero.json") continue
    if (!IMAGE_EXT_REGEX.test(name)) continue

    const fullPath = path.join(HERO_DIR, name)
    let stat
    try {
      stat = fs.statSync(fullPath)
    } catch {
      continue
    }
    if (!stat.isFile()) continue

    const stem = name.replace(IMAGE_EXT_REGEX, "")
    const key = stem.toLowerCase()
    const isWebp = lower.endsWith(".webp")

    if (!groupsByStem.has(key)) {
      groupsByStem.set(key, {
        canonicalStem: stem,
        nonWebpFiles: [],
        webpFile: null,
      })
    }

    const group = groupsByStem.get(key)
    const fileRecord = { name, fullPath, stat }
    if (isWebp) {
      group.webpFile = fileRecord
      group.canonicalStem = stem
    } else {
      group.nonWebpFiles.push(fileRecord)
    }
  }

  const manifestEntries = []

  for (const group of groupsByStem.values()) {
    group.nonWebpFiles.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs)

    const targetStem =
      group.nonWebpFiles[0]?.name.replace(IMAGE_EXT_REGEX, "") ||
      group.canonicalStem
    const targetFilename = `${targetStem}.webp`
    const targetFullPath = path.join(HERO_DIR, targetFilename)

    if (group.nonWebpFiles.length > 0) {
      const master = group.nonWebpFiles[0]
      const srcBuffer = fs.readFileSync(master.fullPath)
      const origMeta = await sharp(srcBuffer).metadata()

      const { data: outBuffer, info } = await encodeVisualLosslessWebp(
        srcBuffer
      )

      const tmpPath = `${targetFullPath}.tmp-${process.pid}`
      fs.writeFileSync(tmpPath, outBuffer)
      fs.renameSync(tmpPath, targetFullPath)
      try {
        fs.utimesSync(targetFullPath, master.stat.atime, master.stat.mtime)
      } catch {
        // ignore timestamp preservation issues on restricted filesystems
      }

      // Remove replaced non-WebP master(s) and any differently-cased duplicate .webp
      for (const nonWebp of group.nonWebpFiles) {
        if (fs.existsSync(nonWebp.fullPath)) {
          fs.unlinkSync(nonWebp.fullPath)
        }
      }
      if (
        group.webpFile &&
        group.webpFile.fullPath !== targetFullPath &&
        fs.existsSync(group.webpFile.fullPath)
      ) {
        fs.unlinkSync(group.webpFile.fullPath)
      }

      const fullHash = sha256Hex(outBuffer)
      const shortHash = fullHash.slice(0, 8)
      const blurDataURL = await generateTonalBlurDataURL(
        outBuffer,
        info.width,
        info.height
      )

      console.log(
        `[optimize-heroes] Optimized ${master.name} (${origMeta.width}x${
          origMeta.height
        }, ${(srcBuffer.length / 1024).toFixed(
          1
        )} KB) -> ${targetFilename} (${info.width}x${info.height}, ${(
          outBuffer.length / 1024
        ).toFixed(1)} KB, blur=${Buffer.byteLength(blurDataURL)}B)`
      )

      manifestEntries.push({
        filename: targetFilename,
        src: `/images/hero/${targetFilename}?v=${shortHash}`,
        width: info.width,
        height: info.height,
        blurDataURL,
        fileHash: fullHash,
        byteSize: outBuffer.length,
      })
      continue
    }

    if (group.webpFile) {
      const webpRecord = group.webpFile
      let webpBuffer = fs.readFileSync(webpRecord.fullPath)
      let fullHash = sha256Hex(webpBuffer)
      const cached = existingByFilename.get(webpRecord.name)

      // Idempotent fast-path: skip re-encoding if file hash/size & bounds already match manifest
      if (
        cached &&
        cached.fileHash === fullHash &&
        cached.byteSize === webpBuffer.length &&
        typeof cached.width === "number" &&
        typeof cached.height === "number" &&
        cached.width <= MAX_WIDTH &&
        cached.height <= MAX_HEIGHT &&
        typeof cached.blurDataURL === "string" &&
        cached.blurDataURL.startsWith("data:image/webp;base64,")
      ) {
        const shortHash = fullHash.slice(0, 8)
        manifestEntries.push({
          filename: webpRecord.name,
          src: `/images/hero/${webpRecord.name}?v=${shortHash}`,
          width: cached.width,
          height: cached.height,
          blurDataURL: cached.blurDataURL,
          fileHash: fullHash,
          byteSize: webpBuffer.length,
        })
        console.log(
          `[optimize-heroes] Verified cached ${webpRecord.name} (${
            cached.width
          }x${cached.height}, ${(webpBuffer.length / 1024).toFixed(1)} KB)`
        )
        continue
      }

      const meta = await sharp(webpBuffer).metadata()
      let finalWidth = meta.width || MAX_WIDTH
      let finalHeight = meta.height || MAX_HEIGHT

      if (finalWidth > MAX_WIDTH || finalHeight > MAX_HEIGHT) {
        const beforeKb = (webpBuffer.length / 1024).toFixed(1)
        const { data: resizedBuffer, info } = await encodeVisualLosslessWebp(
          webpBuffer
        )
        const tmpPath = `${webpRecord.fullPath}.tmp-${process.pid}`
        fs.writeFileSync(tmpPath, resizedBuffer)
        fs.renameSync(tmpPath, webpRecord.fullPath)
        try {
          fs.utimesSync(
            webpRecord.fullPath,
            webpRecord.stat.atime,
            webpRecord.stat.mtime
          )
        } catch {
          // ignore utimes issues
        }
        webpBuffer = resizedBuffer
        fullHash = sha256Hex(webpBuffer)
        finalWidth = info.width
        finalHeight = info.height
        console.log(
          `[optimize-heroes] Downscaled oversized WebP ${webpRecord.name} (${
            meta.width
          }x${meta.height}, ${beforeKb} KB) -> (${finalWidth}x${finalHeight}, ${(
            webpBuffer.length / 1024
          ).toFixed(1)} KB)`
        )
      } else {
        console.log(
          `[optimize-heroes] Indexed native WebP ${webpRecord.name} (${finalWidth}x${finalHeight}, ${(
            webpBuffer.length / 1024
          ).toFixed(1)} KB)`
        )
      }

      const shortHash = fullHash.slice(0, 8)
      const blurDataURL = await generateTonalBlurDataURL(
        webpBuffer,
        finalWidth,
        finalHeight
      )

      manifestEntries.push({
        filename: webpRecord.name,
        src: `/images/hero/${webpRecord.name}?v=${shortHash}`,
        width: finalWidth,
        height: finalHeight,
        blurDataURL,
        fileHash: fullHash,
        byteSize: webpBuffer.length,
      })
    }
  }

  manifestEntries.sort((a, b) => a.filename.localeCompare(b.filename))
  writeManifestIfChanged(manifestEntries, previousManifestRaw)
}

main().catch((err) => {
  console.error("[optimize-heroes] Fatal error:", err)
  process.exit(1)
})
