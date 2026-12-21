// Only the pinned, line-oriented examples assembled by hydrate-pages-demo.sh
// use this dialect. Keep the source checkouts, pins and test bodies verbatim.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Component symbols now resolve across the repository. Use the original pin
// to preserve the component's exact file when two modules define the same name.
function qualifySymbols(body, component, entities) {
  const pins = Object.entries(entities[`component.${component}`]?.signatures ?? {});
  return body.replace(/impl\.symbol\("([^"\n]+)"(?=, purpose = |\))/g, (anchor, name) => {
    const matches = pins.filter(
      ([qualified]) => qualified === name || qualified.endsWith(`::${name}`),
    );
    if (matches.length !== 1 || !matches[0][1].file) return anchor;
    return `${anchor}, file = ${JSON.stringify(matches[0][1].file)}`;
  });
}

export function currentBindings(source, entities = {}) {
  return (
    source
      .replace(
        /^impl\.Bind\(ref\.component\("([^"\n]+)"\)\) \{\n {4}owns = \[[\s\S]*?^\}/gm,
        (body, component) => qualifySymbols(body, component, entities),
      )
      // Some components include both territory and implementation anchors. Concatenate
      // the two lists so neither declaration overwrites the other.
      .replace(
        /^([ \t]*)owns = (\[.*\]|\[\n(?:[ \t].*\n)*?\1\])\n\1code = (?=\[)/gm,
        '$1code = $2 + ',
      )
      .replace(/^([ \t]*|impl\.Bind\(ref\.component\("[^"\n]+"\)\) \{)owns = (?=\[)/gm, '$1code = ')
      .replace(/^([ \t]*)packages = (\[[^\n]*\])$/gm, (_, indent, list) => {
        const packages = JSON.parse(list);
        if (!packages.every((item) => typeof item === 'string')) {
          throw new Error('Expected package names in the pinned example');
        }
        const refs = packages.map((name) => `impl.package(${JSON.stringify(name)})`);
        return `${indent}code = [${refs.join(', ')}]`;
      })
      .replace(/^([ \t]*)governs = /gm, '$1affects = ')
      .replace(/^([ \t]*)verified_by = /gm, '$1verifiers = ')
      .replace(/^([ \t]*)unverified = /gm, '$1gaps = ')
  );
}

if (import.meta.main) {
  const root = process.argv[2];
  const { entities } = JSON.parse(readFileSync(join(root, 'ael.pins'), 'utf8'));
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.k')) continue;
    const path = join(entry.parentPath, entry.name);
    const source = readFileSync(path, 'utf8');
    const converted = currentBindings(source, entities);
    if (converted !== source) writeFileSync(path, converted);
  }
}
