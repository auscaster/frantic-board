import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const CsvReadableStream = require('./vendor/csv-reader-1.0.0/index.js');
const { run } = await import(
  new URL('./vendor/csv-reader-speed-01/solve.js', import.meta.url).href
);

const LONG_X = 'x'.repeat(400000);
const LONG_Y = 'y'.repeat(400000);

function largeCsv(rows = 20000) {
  const parts = [];
  for (let i = 0; i < rows; i++) {
    parts.push(`${i},"name, ${i}",note-${i},flag-${i % 2},\n`);
  }
  return parts.join('');
}

function simpleCsv(rows = 20000) {
  const parts = [];
  for (let i = 0; i < rows; i++) {
    parts.push(`${i},name-${i},value-${i},flag-${i % 2}\n`);
  }
  return parts.join('');
}

function wideCsv(rows = 5000) {
  const parts = [];
  for (let i = 0; i < rows; i++) {
    const fields = [];
    for (let f = 0; f < 10; f++) {
      fields.push(f % 3 === 0 ? `"quoted, value ${i}-${f}"` : `plain-${i}-${f}`);
    }
    parts.push(`${fields.join(',')}\n`);
  }
  return parts.join('');
}

const CASES = [
  { id: 'q1', cat: '1 quote escaping', text: 'a,"he said ""hi""",b\n', expect: 'match' },
  { id: 'q2', cat: '1 quote escaping', text: '"""x""",y\n', expect: 'match' },
  { id: 'q3', cat: '1 quote escaping', text: 'a"b,c\n', expect: 'match' },
  { id: 'q4', cat: '1 quote escaping', text: '"x"",y\n', expect: 'mismatch' },
  { id: 'q5', cat: '1 quote escaping', text: '""""\n', expect: 'match' },
  { id: 'q6', cat: '1 quote escaping', text: '"ab""cd",e\n', expect: 'match' },

  { id: 'n1', cat: '2 embedded newlines', text: '"line1\nline2",b\n', expect: 'match' },
  { id: 'n2', cat: '2 embedded newlines', text: '"line1\r\nline2",b\n', expect: 'mismatch' },
  { id: 'n3', cat: '2 embedded newlines', text: '"line1\rline2",b\n', expect: 'mismatch' },
  { id: 'n4', cat: '2 embedded newlines', text: '"a\nb\nc",d\n', expect: 'match' },
  { id: 'n5', cat: '2 embedded newlines', text: '"x\n",y\n', expect: 'match' },
  { id: 'n6', cat: '2 embedded newlines', text: '"a\r\nb",c\r\nd,e\r\n', expect: 'mismatch' },

  { id: 'c1', cat: '3 CRLF line endings', text: 'a,b\r\nc,d\r\n', expect: 'match' },
  { id: 'c2', cat: '3 CRLF line endings', text: 'a,b\r\nc,d', expect: 'match' },
  { id: 'c3', cat: '3 CRLF line endings', text: 'a,b\r\nc,d\r\ne,f', expect: 'match' },
  { id: 'c4', cat: '3 CRLF line endings', text: 'a,b\r\nc,d\r', expect: 'match' },

  { id: 'f1', cat: '4 empty fields', text: ',,\n', expect: 'match' },
  { id: 'f2', cat: '4 empty fields', text: 'a,,b\n', expect: 'match' },
  { id: 'f3', cat: '4 empty fields', text: 'a,"",b\n', expect: 'match' },
  { id: 'f4', cat: '4 empty fields', text: '"",x\n', expect: 'match' },
  { id: 'f5', cat: '4 empty fields', text: 'a,b,,\n', expect: 'match' },
  { id: 'f6', cat: '4 empty fields', text: ',\n', expect: 'match' },
  { id: 'f7', cat: '4 empty fields', text: '""\n', expect: 'match' },

  { id: 't1', cat: '5 trailing delimiter/NL', text: 'a,b,\n', expect: 'match' },
  { id: 't2', cat: '5 trailing delimiter/NL', text: 'a,b\n', expect: 'match' },
  { id: 't3', cat: '5 trailing delimiter/NL', text: 'a,b\r\n', expect: 'match' },
  { id: 't4', cat: '5 trailing delimiter/NL', text: 'a,b', expect: 'match' },
  { id: 't6', cat: '5 trailing delimiter/NL', text: 'a,b,', expect: 'match' },
  { id: 't7', cat: '5 trailing delimiter/NL', text: 'a,b,\r\n', expect: 'match' },
  { id: 't8', cat: '5 trailing delimiter/NL', text: 'a,b,\nc,d,\r\n', expect: 'match' },

  { id: 'o1', cat: '6 oversized fields', text: `${LONG_X},y\n`, expect: 'match' },
  { id: 'o2', cat: '6 oversized fields', text: `"${LONG_Y}",z\n`, expect: 'match' },
  { id: 'o3', cat: '6 oversized fields', text: `${LONG_X},y,\n`, expect: 'match' },
  { id: 'o4', cat: '6 oversized fields', text: largeCsv(), expect: 'match' },

  { id: 'x1', cat: 'extra stray CR', text: 'a\rb,c\n', expect: 'mismatch' },
  { id: 'x2', cat: 'extra unterminated quote', text: 'a,"unterminated\n', expect: 'mismatch' },
  { id: 'x3', cat: 'extra quote junk', text: '"a"junk,b\n', expect: 'match' },
  { id: 'x4', cat: 'extra BOM', text: '\uFEFFa,b\nc,d\n', expect: 'match' },
  { id: 'x5', cat: 'extra blank line', text: 'a,b\n\nc,d\n', expect: 'mismatch' },
  { id: 'w1', cat: 'extra width pad', text: 'a,b,\nc,d\n', expect: 'mismatch' },
  { id: 'w2', cat: 'extra width cut', text: 'a,b\nc,d,e\n', expect: 'mismatch' },
  { id: 'w3', cat: 'extra width pad', text: 'a,b,c\nd,e\n', expect: 'mismatch' },
];

function refParse(text, options, chunkSize = 4096) {
  return new Promise((resolve, reject) => {
    const rows = [];
    const stream = CsvReadableStream(options);
    stream.on('data', (row) => rows.push(row));
    stream.on('end', () => resolve(rows));
    stream.on('error', reject);
    let start = 0;
    while (start < text.length) {
      let end = Math.min(start + chunkSize, text.length);
      if (end < text.length) {
        const last = text.charCodeAt(end - 1);
        if (last >= 0xd800 && last <= 0xdbff) end -= 1;
      }
      stream.write(text.slice(start, end));
      start = end;
    }
    stream.end();
  });
}

function refParseSingleWrite(text, options) {
  return new Promise((resolve, reject) => {
    const rows = [];
    const stream = CsvReadableStream(options);
    stream.on('data', (row) => rows.push(row));
    stream.on('end', () => resolve(rows));
    stream.on('error', reject);
    stream.end(text);
  });
}

function eq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function clip(value, limit = 220) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (text === undefined) return String(value);
  return text.length > limit ? `${text.slice(0, limit)}...(${text.length} chars)` : text;
}

async function bestTime(fn, runs = 3) {
  let best = Infinity;
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    await fn();
    const elapsed = performance.now() - start;
    if (elapsed < best) best = elapsed;
  }
  return best;
}

async function main() {
  const results = [];
  for (const testCase of CASES) {
    const refDefault = await refParse(testCase.text);
    const refSkip = await refParse(testCase.text, { skipEmptyLines: true });
    const candidate = run({ text: testCase.text, header: false });
    const primary = eq(refDefault, candidate.rows);
    results.push({
      id: testCase.id,
      cat: testCase.cat,
      text: testCase.text,
      expect: testCase.expect,
      observed: primary ? 'match' : 'mismatch',
      primary,
      secondary: eq(refSkip, candidate.rows),
      refDefault,
      refSkip,
      rows: candidate.rows,
      errors: candidate.errors,
    });
  }

  const header = ['id', 'category', 'default', 'skipEmpty', 'expected', 'verdict'];
  const rows = results.map((r) => [
    r.id,
    r.cat,
    r.primary ? 'match' : 'MISMATCH',
    r.secondary ? 'match' : 'MISMATCH',
    r.expect,
    r.observed === r.expect ? 'ok' : 'UNEXPECTED',
  ]);
  const widths = header.map((h, i) =>
    Math.max(h.length, ...rows.map((row) => row[i].length))
  );
  const line = (cells) => cells.map((c, i) => c.padEnd(widths[i])).join('  ');
  console.log(line(header));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const row of rows) console.log(line(row));

  const findings = results.filter((r) => r.observed === 'mismatch');
  const unexpected = results.filter((r) => r.observed !== r.expect);
  const optionSensitive = results.filter((r) => r.primary !== r.secondary);
  const errorCases = results.filter((r) => r.errors.length > 0);

  console.log('');
  console.log(`cases: ${results.length}`);
  console.log(`findings (csv-reader 1.0.0 default options != solve.js): ${findings.length}`);
  console.log(`unexpected (result differs from recorded expectation): ${unexpected.length}`);
  console.log(
    `option-sensitive (result differs under skipEmptyLines: true): ${
      optionSensitive.map((r) => r.id).join(', ') || 'none'
    }`
  );
  console.log(
    `solve.js reported errors csv-reader cannot: ${
      errorCases.map((r) => `${r.id}[${[...new Set(r.errors.map((e) => e.code))].join('|')}]`).join(', ') ||
      'none'
    }`
  );

  console.log('');
  console.log('=== minimal repros for every mismatch ===');
  for (const r of findings) {
    console.log(`--- ${r.id} (${r.cat}) ---`);
    console.log(`  input    : ${clip(JSON.stringify(r.text))}`);
    console.log(`  expected : ${clip(r.refDefault)}`);
    console.log(`  actual   : ${clip(r.rows)}`);
    if (r.errors.length) console.log(`  errors   : ${clip(r.errors)}`);
  }

  const benches = [
    ['simple unquoted 5000x4', simpleCsv(5000)],
    ['mixed quoted 5000x5', largeCsv(5000)],
    ['wide quoted 5000x10', wideCsv(5000)],
  ];
  const benchResults = [];
  for (const [label, text] of benches) {
    const refMs = await bestTime(() => refParseSingleWrite(text), 10);
    const candMs = await bestTime(() => run({ text, header: false }), 10);
    benchResults.push({ label, bytes: text.length, refMs, candMs });
    console.log('');
    console.log(
      `bench ${label} (informational, ${text.length} bytes): ` +
        `csv-reader 1.0.0 = ${refMs.toFixed(1)} ms, solve.js = ${candMs.toFixed(1)} ms, ` +
        `speedup = ${(refMs / candMs).toFixed(2)}x`
    );
  }

  const probeSizes = [1000, 2000, 4000, 6000, 8000, 10000, 12000, 16000, 20000];
  const probe = [];
  for (const size of probeSizes) {
    const text = `${'a,b\n'.repeat(size)}`;
    try {
      await refParseSingleWrite(text);
      probe.push(`${size}:ok`);
    } catch (error) {
      probe.push(`${size}:${error.name}`);
    }
  }
  console.log('');
  console.log(
    'reference single-write row probe (csv-reader 1.0.0 recurses once per row): ' +
      probe.join(' ')
  );

  const jsonIndex = process.argv.indexOf('--json');
  if (jsonIndex !== -1 && process.argv[jsonIndex + 1]) {
    writeFileSync(
      process.argv[jsonIndex + 1],
      JSON.stringify(
        {
          node: process.version,
          cases: results.map((r) => ({
            id: r.id,
            cat: r.cat,
            input: r.text,
            expect: r.expect,
            observed: r.observed,
            defaultMatches: r.primary,
            skipEmptyLinesMatches: r.secondary,
            expected: r.refDefault,
            actual: r.rows,
            errors: r.errors,
          })),
          bench: benchResults,
          singleWriteProbe: probe,
        },
        null,
        2
      )
    );
    console.log(`json written: ${process.argv[jsonIndex + 1]}`);
  }

  console.log('');
  if (unexpected.length > 0) {
    console.log(
      `RESULT: FAIL - ${unexpected.length} case(s) did not reproduce the recorded finding: ${unexpected
        .map((r) => r.id)
        .join(', ')}`
    );
    process.exitCode = 1;
  } else {
    console.log('RESULT: OK - all recorded findings reproduce on this machine');
  }
}

await main();
