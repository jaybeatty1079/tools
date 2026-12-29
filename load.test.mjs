// Load check for the four tools with no tests of their own: scripts parse, embedded JSON parses, local files exist. Run: node load.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm';
import {execFileSync} from 'node:child_process'; import {fileURLToPath} from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));

const PAGES = {
  'biologics-atlas': ['index.html'], 'aca-book': ['index.html'], 'pulse-book': ['index.html'],
  'pool-advent': ['index.html', 'advent.html', 'leaderboard.html', 'privacy.html', 'shot/shot.html'],
};

function parses(code, isModule, name) {
  if (isModule) execFileSync(process.execPath, ['--input-type=module', '--check'], {input: code, stdio: ['pipe', 'ignore', 'pipe']});
  else new vm.Script(code, {filename: name});
}

for (const [tool, pages] of Object.entries(PAGES)) {
  for (const page of pages) {
    const file = path.join(root, tool, page), html = fs.readFileSync(file, 'utf8');
    for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      const src = attrs.match(/\bsrc="([^"]+)"/)?.[1], type = attrs.match(/\btype="([^"]+)"/)?.[1] || '';
      if (/json|importmap/.test(type)) JSON.parse(code);
      else if (type === 'text/plain') parses(code, true, file);
      else if (!src) parses(code, type === 'module', file);
      else if (!/^https?:/.test(src)) parses(fs.readFileSync(path.join(path.dirname(file), src), 'utf8'), type === 'module', src);
    }
    // markup only: script bodies build their own URLs
    for (const [, ref] of html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/g, '$1</script>').matchAll(/\b(?:src|href|poster)="([^"#]+)"/g)) {
      if (/^(https?:|data:|mailto:|tel:|blob:)/.test(ref)) continue;
      const target = path.join(path.dirname(file), ref.split('?')[0]);
      assert.ok(fs.existsSync(target), `${tool}/${page}: missing ${ref}`);
    }
  }
  console.log(`${tool}: loads`);
}
JSON.parse(fs.readFileSync(path.join(root, 'pool-advent/shot/solves.json'), 'utf8'));
