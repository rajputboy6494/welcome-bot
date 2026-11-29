const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DIRS = ['src', 'scripts'];

function collectJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(fullPath);
    }
  }
  return results;
}

const files = TARGET_DIRS.flatMap((dir) => collectJsFiles(path.join(ROOT, dir)));
let failures = 0;

for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    failures += 1;
    const stderr = err.stderr ? err.stderr.toString() : err.message;
    console.error(`Syntax check failed: ${path.relative(ROOT, file)}\n${stderr}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} file(s) failed syntax check.`);
  process.exit(1);
}

console.log(`Syntax check passed (${files.length} files).`);
