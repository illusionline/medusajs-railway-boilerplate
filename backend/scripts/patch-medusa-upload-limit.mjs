import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024 // 26214400 bytes (25MB)
const MAX_FILE_SIZE_LABEL = "25MB"
const MAX_BATCH_FILES = 50

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const backendRoot = path.resolve(__dirname, "..")

/**
 * Resolves all unique real directories for a given package across `backend/node_modules`,
 * `process.cwd()/node_modules`, and `.medusa/server/node_modules` (if present).
 */
function resolvePackageDirs(packageName) {
  const dirs = new Set()
  const searchRoots = [
    backendRoot,
    process.cwd(),
    path.join(backendRoot, ".medusa", "server"),
  ]

  for (const root of searchRoots) {
    if (!fs.existsSync(root)) {
      continue
    }

    const directCandidate = path.join(root, "node_modules", ...packageName.split("/"))
    if (fs.existsSync(directCandidate)) {
      try {
        dirs.add(fs.realpathSync(directCandidate))
      } catch {
        // ignore broken symlink during intermediate install step
      }
    }

    try {
      const req = createRequire(path.join(root, "package.json"))
      const entryPath = req.resolve(packageName)
      let cursor = path.dirname(entryPath)
      while (cursor && cursor !== path.dirname(cursor)) {
        const pkgJson = path.join(cursor, "package.json")
        if (fs.existsSync(pkgJson)) {
          const parsed = JSON.parse(fs.readFileSync(pkgJson, "utf8"))
          if (parsed?.name === packageName) {
            dirs.add(fs.realpathSync(cursor))
            break
          }
        }
        cursor = path.dirname(cursor)
      }
    } catch {
      // package may not be installed in this root yet
    }
  }

  return Array.from(dirs)
}

function patchDashboardDir(dashboardDir) {
  let patchedCount = 0
  let alreadyPatchedCount = 0

  const candidateFiles = []
  const distDir = path.join(dashboardDir, "dist")
  if (fs.existsSync(distDir)) {
    for (const entry of fs.readdirSync(distDir, { withFileTypes: true })) {
      if (entry.isFile() && /\.(m?js)$/.test(entry.name)) {
        candidateFiles.push(path.join(distDir, entry.name))
      }
    }
  }

  const srcFiles = [
    path.join(dashboardDir, "src/components/common/file-upload/file-upload.tsx"),
    path.join(
      dashboardDir,
      "src/routes/products/common/components/upload-media-form-item/upload-media-form-item.tsx"
    ),
  ]
  for (const srcFile of srcFiles) {
    if (fs.existsSync(srcFile)) {
      candidateFiles.push(srcFile)
    }
  }

  for (const filePath of candidateFiles) {
    const original = fs.readFileSync(filePath, "utf8")
    let updated = original

    // 1. Raise DEFAULT_MAX_FILE_SIZE from 1MB (1024 * 1024) to 25MB (26214400)
    updated = updated.replace(
      /DEFAULT_MAX_FILE_SIZE\s*=\s*1024\s*\*\s*1024(\s*\/\/\s*1MB)?/g,
      (_, comment) =>
        comment
          ? `DEFAULT_MAX_FILE_SIZE = ${MAX_FILE_SIZE_BYTES} // ${MAX_FILE_SIZE_LABEL}`
          : `DEFAULT_MAX_FILE_SIZE = ${MAX_FILE_SIZE_BYTES}`
    )

    // 2. Update validation error label in UploadMediaFormItem from "1MB" to "25MB"
    updated = updated.replace(
      /("products\.media\.fileTooLarge",\s*\{[\s\S]{0,160}?\bsize:\s*)"1MB"/g,
      `$1"${MAX_FILE_SIZE_LABEL}"`
    )

    if (updated !== original) {
      fs.writeFileSync(filePath, updated, "utf8")
      patchedCount += 1
    } else if (
      original.includes(`DEFAULT_MAX_FILE_SIZE = ${MAX_FILE_SIZE_BYTES}`) ||
      original.includes(`size: "${MAX_FILE_SIZE_LABEL}"`)
    ) {
      alreadyPatchedCount += 1
    }
  }

  // Verify the compiled dashboard ESM + CJS outputs carry the 25MB (26214400) limit
  if (fs.existsSync(distDir)) {
    let foundEsmLimit = false
    let foundCjsLimit = false

    for (const entry of fs.readdirSync(distDir)) {
      if (!/\.(m?js)$/.test(entry)) continue
      const content = fs.readFileSync(path.join(distDir, entry), "utf8")
      if (/DEFAULT_MAX_FILE_SIZE\s*=\s*1024\s*\*\s*1024/.test(content)) {
        throw new Error(
          `[patch-medusa-upload-limit] Unpatched 1MB DEFAULT_MAX_FILE_SIZE remained in ${path.join(distDir, entry)}`
        )
      }
      if (content.includes(`DEFAULT_MAX_FILE_SIZE = ${MAX_FILE_SIZE_BYTES}`)) {
        if (entry.endsWith(".mjs")) foundEsmLimit = true
        if (entry === "app.js") foundCjsLimit = true
      }
    }

    if (!foundEsmLimit || !foundCjsLimit) {
      throw new Error(
        `[patch-medusa-upload-limit] Could not verify ${MAX_FILE_SIZE_BYTES} limit in @medusajs/dashboard dist (${dashboardDir})`
      )
    }
  }

  return { patchedCount, alreadyPatchedCount }
}

function patchMedusaUploadsMiddleware(medusaDir) {
  const mwFile = path.join(medusaDir, "dist/api/admin/uploads/middlewares.js")
  if (!fs.existsSync(mwFile)) {
    return { patched: false, alreadyPatched: false }
  }

  const original = fs.readFileSync(mwFile, "utf8")
  const targetLimits = `limits: { fileSize: ${MAX_FILE_SIZE_BYTES}, fieldSize: ${MAX_FILE_SIZE_BYTES}, files: ${MAX_BATCH_FILES} }`

  if (original.includes(`fileSize: ${MAX_FILE_SIZE_BYTES}`)) {
    return { patched: false, alreadyPatched: true }
  }

  const updated = original.replace(
    /\(\{\s*storage:\s*multer_1\.default\.memoryStorage\(\)\s*\}\)/g,
    `({ storage: multer_1.default.memoryStorage(), ${targetLimits} })`
  )

  if (updated === original || !updated.includes(`fileSize: ${MAX_FILE_SIZE_BYTES}`)) {
    throw new Error(
      `[patch-medusa-upload-limit] Failed to patch multer limits in ${mwFile}`
    )
  }

  fs.writeFileSync(mwFile, updated, "utf8")
  return { patched: true, alreadyPatched: false }
}

function main() {
  const dashboardDirs = resolvePackageDirs("@medusajs/dashboard")
  const medusaDirs = resolvePackageDirs("@medusajs/medusa")

  let totalPatched = 0
  let totalVerified = 0

  for (const dir of dashboardDirs) {
    const { patchedCount, alreadyPatchedCount } = patchDashboardDir(dir)
    totalPatched += patchedCount
    totalVerified += patchedCount + alreadyPatchedCount
  }

  for (const dir of medusaDirs) {
    const { patched, alreadyPatched } = patchMedusaUploadsMiddleware(dir)
    if (patched) totalPatched += 1
    if (patched || alreadyPatched) totalVerified += 1
  }

  console.log(
    `[patch-medusa-upload-limit] 25MB (${MAX_FILE_SIZE_BYTES} bytes) upload limit active (${totalPatched} file(s) updated, ${totalVerified} verified across ${dashboardDirs.length} dashboard + ${medusaDirs.length} medusa instance(s)).`
  )
}

main()
