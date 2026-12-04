#!/usr/bin/env node

/**
 * Price-sync check: the storefront displays prices from
 * content/playbooks/*.mdx while the backend CHARGES from server/src/catalog.js.
 * This script fails when they disagree so a content edit can never silently
 * change what buyers pay vs. what they see.
 *
 * Run: npm run check:prices (from server/)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG, getPrice } from '../src/catalog.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, '..', '..');
const contentDir = path.join(repoRoot, 'content', 'playbooks');

function parseFrontmatterPricing(file) {
  const raw = fs.readFileSync(file, 'utf-8');
  const match = raw.match(/^---\n([\s\S]*?)\n---/);
  if (!match) throw new Error('No frontmatter block.');
  const fm = match[1];
  const pick = (key) => {
    const m = fm.match(new RegExp(`^\\s*${key}:\\s*(.+?)\\s*$`, 'm'));
    return m ? m[1].replace(/^["']|["']$/g, '') : null;
  };
  const pickNested = (parent, key) => {
    const block = fm.match(new RegExp(`^${parent}:\\s*\\n((?:\\s+.+\\n?)+)`, 'm'));
    if (!block) return null;
    const m = block[1].match(new RegExp(`^\\s*${key}:\\s*(.+?)\\s*$`, 'm'));
    return m ? m[1].replace(/^["']|["']$/g, '') : null;
  };
  return {
    id: pick('id'),
    regular: Number(pickNested('pricing', 'regular')),
    launch: Number(pickNested('pricing', 'launch')),
    currency: pickNested('pricing', 'currency'),
    promoActive: pickNested('pricing', 'promoActive') === 'true',
  };
}

let failures = 0;
const files = fs.existsSync(contentDir) ? fs.readdirSync(contentDir).filter((f) => f.endsWith('.mdx')) : [];
if (files.length === 0) {
  console.error('check:prices: no MDX playbooks found.');
  process.exit(1);
}
for (const file of files) {
  const pricing = parseFrontmatterPricing(path.join(contentDir, file));
  const entry = CATALOG[pricing.id];
  if (!entry) {
    console.error(`FAIL ${file}: id "${pricing.id}" has no server catalog entry.`);
    failures += 1;
    continue;
  }
  const checks = [
    ['regular', pricing.regular, entry.regular],
    ['launch', pricing.launch, entry.launch],
    ['currency', pricing.currency, entry.currency],
    ['promoActive', pricing.promoActive, entry.promoActive],
  ];
  for (const [field, mdxValue, serverValue] of checks) {
    if (mdxValue !== serverValue) {
      console.error(`FAIL ${file}: pricing.${field} MDX=${mdxValue} server=${serverValue}`);
      failures += 1;
    }
  }
  if (failures === 0) {
    const charge = getPrice(entry);
    console.log(`OK ${file}: display matches server charge (${entry.currency} ${charge / 100}).`);
  }
}
if (failures > 0) {
  console.error(`\ncheck:prices: ${failures} mismatch(es). Fix server/src/catalog.js or the MDX frontmatter.`);
  process.exit(1);
}
console.log('check:prices: all playbook prices in sync.');
