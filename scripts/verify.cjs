/**
 * Deterministic checks for dsh-baseline-elite's override patch.
 * Usage (Electron-as-Node, because the YAML parser ships inside app.asar):
 *   ELECTRON_RUN_AS_NODE=1 "<dsh exe>" scripts/verify.cjs "<dsh node_modules>" "<dump-config.yml>"
 */
const fs = require('fs');
const path = require('path');
const MODULES = process.argv[2];
const DUMP = process.argv[3];
if (!MODULES || !DUMP) {
  console.error('usage: verify.cjs <dsh node_modules> <dump-config.yml>');
  process.exit(2);
}
const YAML = require(path.join(MODULES, 'yaml'));
const jsTag = { identify: () => false, tag: '!js', resolve: () => 'JS_EXPR' };
const load = f => YAML.parse(fs.readFileSync(f, 'utf8').replace(/!!js\b/g, '!js'), { customTags: [jsTag], uniqueKeys: false });

const patch = load(path.join(__dirname, '..', 'cordis.patch.yml'));
const dump = load(DUMP);
const failures = [];
let checked = 0;
const ok = (cond, msg) => { checked++; if (!cond) failures.push(msg); };

function collect(node, out = [], prefix = '') {
  if (Array.isArray(node)) for (const x of node) collect(x, out, prefix);
  else if (node && typeof node === 'object') {
    const here = typeof node.id === 'string' && typeof node.name === 'string'
      ? (prefix ? prefix + '/' + node.id : node.id) : null;
    if (here) out.push({ ...node, _key: here });
    for (const k of ['config', 'plugins', 'insert']) if (node[k]) collect(node[k], out, here || prefix);
  }
  return out;
}
const byKey = rows => new Map(rows.map(x => [x._key, x]));
const dumpRows = collect(dump);
const EXPECT = { standard: 1, ptc: 3, cordis: 5 };
const REQUIRE_ROWS = ['persona', 'agent-instructions', 'str-replace-editor', 'tool-fs', 'tool-fs-search',
  'compaction/compaction-basic', 'compaction/tool-result-pruner', 'planning/plan-mode'];
const REMOVED = ['@deepseek-ai/dsh-tool-office', '@deepseek-ai/dsh-workflow-ptc',
  '@deepseek-ai/dsh-tool-workflow', '@deepseek-ai/dsh-tool-ralph'];
const VARS = /\{\{(\w+)\}\}/g;

for (const [id, order] of Object.entries(EXPECT)) {
  const key = 'preset-' + id;
  const overrides = patch.filter(x => x.id === key);
  ok(overrides.length === 1, `${key}: expected 1 override, got ${overrides.length}`);
  const cfg = overrides[0]?.config;
  ok(cfg?.id === id && cfg?.order === order && cfg?.name === undefined,
    `${key}: config.id/order must be ${id}/${order} with no config.name (keeps built-in i18n)`);
  const rows = dumpRows.filter(x => x.id === key);
  ok(rows.length === 1, `${key}: dump must contain exactly 1 row, got ${rows.length}`);
  const entries = collect(rows[0]?.config?.plugins ?? []);
  const byId = byKey(entries);
  for (const r of REQUIRE_ROWS) ok(byId.has(r), `${key}: missing ${r}`);
  const persona = byId.get('persona')?.config;
  const prefix = persona?.prefix ?? '';
  const vars = [...new Set([...prefix.matchAll(VARS)].map(m => m[1]))];
  ok(vars.every(v => v === 'model' || v === 'provider'), `${key}: unsafe prompt variables ${vars}`);
  ok(prefix.includes('三道检验闸门') && prefix.includes('前缀与缓存纪律'), `${key}: persona missing shared discipline`);
  const comp = byId.get('compaction/compaction-basic')?.config;
  ok(comp?.thresholdRatio === 0.9 && comp?.retainRatio === 0.4, `${key}: compaction ratios`);
  const pruner = byId.get('compaction/tool-result-pruner')?.config;
  ok(pruner?.thresholdChars === 32768 && pruner?.headChars === 16384 && pruner?.tailChars === 8192, `${key}: pruner limits`);
  ok(byId.get('tool-fs')?.config?.applyPatch === false, `${key}: tool-fs.applyPatch`);
  ok(byId.get('tool-fs-search')?.config?.sampleOverCapGlobResults === false, `${key}: fs search no sampling`);
  ok((byId.get('planning/plan-mode')?.config?.section ?? '').includes('Every plan names its proof'), `${key}: plan proof gate`);
  for (const e of entries) {
    ok(typeof e.name !== 'string' || !REMOVED.includes(e.name), `${key}: removed package ${e.name}`);
    if (typeof e.name === 'string' && e.name.startsWith('@deepseek-ai/')) {
      const pkg = e.name.split('/').slice(0, e.name.startsWith('@') ? 2 : 1).join('/');
      ok(fs.existsSync(path.join(MODULES, pkg)), `${key}: package not installed: ${pkg}`);
    }
  }
  // Mode-specific contracts, matching 0.4.0 built-ins.
  if (id === 'ptc') {
    ok(byId.has('tool-registry-ptc') && !byId.has('tool-cordis'), 'ptc: registry must replace tool-cordis');
    ok(byId.has('tool-document'), 'ptc: tool-document must remain');
  } else if (id === 'cordis') {
    ok(byId.has('tool-cordis') && !byId.has('tool-document'), 'cordis: cordis tool without document');
    ok((byId.get('tool-skill')?.config?.excludedSkills ?? []).join(',') === 'official-plugins,personalized-pages',
      'cordis: excludedSkills');
    ok(typeof byId.get('tool-plugin-market')?.disabled === 'string', 'cordis: market disabled by JS expr');
  } else {
    ok(byId.has('tool-cordis') && byId.has('tool-document'), 'standard: cordis + document');
    ok(byId.get('tool-plugin-market')?.disabled === true, 'standard: market disabled');
  }
}
console.log(`checked=${checked} failures=${failures.length}`);
if (failures.length) { console.log(failures.join('\n')); process.exit(1); }
