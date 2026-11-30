#!/usr/bin/env node
/**
 * Import a local, temporary .env-style secrets file into Vercel or GitHub
 * without printing the values.
 *
 * The agent may run this script. It must not open the secrets file, cat it, or
 * pass its contents to a model. Values are read from disk, sent to the CLI, and
 * never written to stdout/stderr.
 *
 * Usage:
 *   bun scripts/import-secrets.mjs --file ~/Desktop/launchpad-secrets.env \
 *     --target vercel --environment all --delete
 *
 *   bun scripts/import-secrets.mjs --file ~/Desktop/secrets.env --dry-run
 */
import { readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { allowedKeysFromExample, parseSecretContent, redactSecrets } from './secret-file.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function argValue(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`)
  if (index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith('--')) {
    return process.argv[index + 1]
  }
  const inline = process.argv.find((value) => value.startsWith(`--${name}=`))
  return inline ? inline.slice(name.length + 3) : fallback
}

function hasFlag(name) {
  return process.argv.includes(`--${name}`)
}

function expandHome(path) {
  if (path === '~') return homedir()
  if (path.startsWith('~/')) return join(homedir(), path.slice(2))
  return path
}

async function allowedKeys() {
  const example = await readFile(join(root, '.env.example'), 'utf8')
  return allowedKeysFromExample(example)
}

async function parseSecrets(file) {
  const content = await readFile(file, 'utf8')
  const allowed = await allowedKeys()
  return parseSecretContent(content, allowed)
}

function commandExists(command) {
  const result = spawnSync(command, ['--version'], { encoding: 'utf8' })
  return result.status === 0
}

function fail(message) {
  console.error(message)
  process.exit(1)
}

async function importToVercel(entries, environments, secrets) {
  if (!commandExists('vercel')) {
    fail('Vercel CLI is missing. Install it with `npm i -g vercel` and run `vercel login`.')
  }
  try {
    await stat(join(root, '.vercel', 'project.json'))
  } catch {
    fail('This repo is not linked to Vercel. Run `vercel link` first.')
  }

  const failures = []
  for (const environment of environments) {
    for (const [key, value] of entries) {
      const result = spawnSync(
        'vercel',
        ['env', 'add', key, '--environment', environment, '--value', value, '--yes', '--force'],
        { encoding: 'utf8' },
      )
      if (result.status === 0) {
        console.log(`OK  ${key} -> Vercel/${environment}`)
      } else {
        failures.push(key)
        console.error(
          `FAIL ${key} -> Vercel/${environment}: ${redactSecrets(result.stderr || result.stdout, secrets).trim()}`,
        )
      }
    }
  }
  return failures
}

async function importToGitHub(entries, secrets) {
  if (!commandExists('gh')) {
    fail('GitHub CLI is missing. Install it with `brew install gh` and run `gh auth login`.')
  }
  const auth = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8' })
  if (auth.status !== 0) fail('GitHub CLI is not authenticated. Run `gh auth login`.')

  const failures = []
  for (const [key, value] of entries) {
    // Use stdin so the value does not appear in the process argument list.
    const result = spawnSync('gh', ['secret', 'set', key], {
      input: value,
      encoding: 'utf8',
    })
    if (result.status === 0) {
      console.log(`OK  ${key} -> GitHub Actions secret`)
    } else {
      failures.push(key)
      console.error(
        `FAIL ${key} -> GitHub Actions: ${redactSecrets(result.stderr || result.stdout, secrets).trim()}`,
      )
    }
  }
  return failures
}

async function main() {
  const file = expandHome(argValue('file'))
  const target = argValue('target', 'vercel')
  const environment = argValue('environment', 'production')
  const dryRun = hasFlag('dry-run')
  const deleteFile = hasFlag('delete')
  const only = argValue('only')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)

  if (!file) fail('Pass --file <path>. Example: --file ~/Desktop/launchpad-secrets.env')
  if (!['vercel', 'github'].includes(target)) fail('--target must be `vercel` or `github`.')
  if (target === 'vercel' && !['production', 'preview', 'development', 'all'].includes(environment)) {
    fail('--environment must be production, preview, development or all.')
  }

  const { values, skipped, empty } = await parseSecrets(file)
  let entries = [...values.entries()]
  if (only.length) entries = entries.filter(([key]) => only.includes(key))
  if (!entries.length) fail(`No importable keys found in ${file}.`)
  if (skipped.length) console.log(`Skipped unknown keys: ${skipped.join(', ')}`)
  if (empty.length) console.log(`Skipped empty keys: ${empty.join(', ')}`)

  const environments =
    target === 'vercel' && environment === 'all'
      ? ['production', 'preview']
      : [environment]

  if (dryRun) {
    for (const [key] of entries) {
      const destinations =
        target === 'vercel' ? environments.map((name) => `vercel/${name}`).join(', ') : 'github'
      console.log(`DRY ${key} -> ${destinations}`)
    }
    return
  }

  const secrets = entries.map(([, value]) => value)
  const failures =
    target === 'vercel'
      ? await importToVercel(entries, environments, secrets)
      : await importToGitHub(entries, secrets)

  if (failures.length) {
    fail(`Imported with ${failures.length} failure(s). The secrets file was not deleted.`)
  }

  if (deleteFile) {
    const size = (await stat(file)).size
    await writeFile(file, Buffer.alloc(size, 0))
    await unlink(file)
    console.log(`Deleted ${file}`)
  } else {
    console.log('Done. Delete the temporary secrets file when you are finished.')
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Secret import failed.')
  process.exit(1)
})
