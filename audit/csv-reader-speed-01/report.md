# Independent audit — csv-reader-speed-01 (Frantic bounty #154, issue #615)

Audit of the fast CSV parser entry against `csv-reader@1.0.0`, covering every
boundary case named in the bounty acceptance criteria.

## 1. Scope and provenance

| Item | Value |
| --- | --- |
| Audited entry | https://github.com/noisy-fly/csv-reader-speed-01 |
| Audited commit | `96bd7fdc4992d4366c5dfa13c4b0aee08b692c9a` |
| Files audited | `solve.js` (the parser), `main.ts` (the driver) |
| Reference | `csv-reader@1.0.0` (npm), `index.js` |
| Reference tarball SHA-1 | `52f62112cd668c480735c0a0442a2a198b3aff75` (matches the shasum published by npm) |
| Harness | `audit.test.mjs` (Node v26.13.1, no dependencies installed) |
| Licenses | MIT (both projects), vendored verbatim under `vendor/` |

Both audited sources are vendored unchanged in `vendor/` so the report and the
test are reproducible offline. `main.ts` is a thin driver: it reads
`cases.json`, calls `run()` per case, writes `answers.json`, and tunes one V8
flag. It contains no parsing logic, so all findings below concern `solve.js`.

## 2. Method

1. Load `csv-reader@1.0.0` (the reference) and `run()` from the audited
   `solve.js` (the candidate).
2. For each case, parse the same input with both and compare the resulting
   rows as JSON. The candidate is called as `run({ text, header: false })`
   because `csv-reader` has no header mode — this keeps the comparison at the
   record/field level.
3. The reference is evaluated twice: with **default options** (primary, this is
   what `new CsvReadableStream()` returns) and with `{ skipEmptyLines: true }`
   (secondary, the option set that reproduces the candidate's documented
   "empty lines are no records" policy).
4. The reference is fed in 4096-character chunks. Reason: `csv-reader@1.0.0`
   recurses once per row (`index.js:206`) and throws
   `RangeError: Maximum call stack size exceeded` when a single write carries
   more than ~6000 rows (probe in the harness: `6000:ok`, `8000:RangeError`).
   Chunk boundaries are surrogate-safe; the reference's own CRLF/quote
   peek logic handles them.
5. `solve.js` additionally emits an `errors` array (`stray_cr`,
   `quote_junk`, `unterminated_quote`, `short_row`, `long_row`). `csv-reader`
   has no error channel, so errors are recorded as extra information and do
   not affect pass/fail — only row content is compared.
6. The test exits `0` when every case reproduces the finding recorded in this
   report, and `1` if a result drifts. It is a reproducibility check for the
   audit, not a claim that the candidate is correct.

## 3. Security review of the audited code

- `solve.js`: pure string/regex parsing, no `fs`, `net`, `child_process`,
  `eval`, or dynamic code loading.
- `main.ts`: reads `MAKEFUN_INPUT_DIR/cases.json`, writes
   `MAKEFUN_OUTPUT_DIR/answers.json`, sets one V8 flag. Local file I/O only.
- `csv-reader@1.0.0`: single 7.7 KB `index.js`, zero npm dependencies, a
   `stream.Transform` with no I/O beyond the stream itself. Published tarball
   hash verified against the registry shasum.

Verdict: **Safe** — nothing was installed from the network; both sources were
read in full before being executed, and they are vendored here for review.

## 4. Per-item pass/fail report

`default` = candidate rows vs `csv-reader` default options.
`skipEmpty` = candidate rows vs `csv-reader { skipEmptyLines: true }`.
`expected` = the recorded finding; `verdict` = did the run reproduce it.

```
id  category                  default   skipEmpty  expected  verdict
--  ------------------------  --------  ---------  --------  -------
q1  1 quote escaping          match     match      match     ok
q2  1 quote escaping          match     match      match     ok
q3  1 quote escaping          match     match      match     ok
q4  1 quote escaping          MISMATCH  MISMATCH   mismatch  ok
q5  1 quote escaping          match     match      match     ok
q6  1 quote escaping          match     match      match     ok
n1  2 embedded newlines       match     match      match     ok
n2  2 embedded newlines       MISMATCH  MISMATCH   mismatch  ok
n3  2 embedded newlines       MISMATCH  MISMATCH   mismatch  ok
n4  2 embedded newlines       match     match      match     ok
n5  2 embedded newlines       match     match      match     ok
n6  2 embedded newlines       MISMATCH  MISMATCH   mismatch  ok
c1  3 CRLF line endings       match     match      match     ok
c2  3 CRLF line endings       match     match      match     ok
c3  3 CRLF line endings       match     match      match     ok
c4  3 CRLF line endings       match     match      match     ok
f1  4 empty fields            match     match      match     ok
f2  4 empty fields            match     match      match     ok
f3  4 empty fields            match     match      match     ok
f4  4 empty fields            match     match      match     ok
f5  4 empty fields            match     match      match     ok
f6  4 empty fields            match     match      match     ok
f7  4 empty fields            match     MISMATCH   match     ok
t1  5 trailing delimiter/NL   match     match      match     ok
t2  5 trailing delimiter/NL   match     match      match     ok
t3  5 trailing delimiter/NL   match     match      match     ok
t4  5 trailing delimiter/NL   match     match      match     ok
t6  5 trailing delimiter/NL   match     match      match     ok
t7  5 trailing delimiter/NL   match     match      match     ok
t8  5 trailing delimiter/NL   match     match      match     ok
o1  6 oversized fields        match     match      match     ok
o2  6 oversized fields        match     match      match     ok
o3  6 oversized fields        match     match      match     ok
o4  6 oversized fields        match     match      match     ok
x1  extra stray CR            MISMATCH  MISMATCH   mismatch  ok
x2  extra unterminated quote  MISMATCH  MISMATCH   mismatch  ok
x3  extra quote junk          match     match      match     ok
x4  extra BOM                 match     match      match     ok
x5  extra blank line          MISMATCH  match      mismatch  ok
w1  extra width pad           MISMATCH  MISMATCH   mismatch  ok
w2  extra width cut           MISMATCH  MISMATCH   mismatch  ok
w3  extra width pad           MISMATCH  MISMATCH   mismatch  ok

cases: 42, findings: 10, unexpected: 0
option-sensitive: f7, x5
```

Case inputs (JSON-escaped):

| id | input |
| --- | --- |
| q1 | `a,"he said ""hi""",b\n` |
| q2 | `"""x""",y\n` |
| q3 | `a"b,c\n` |
| q4 | `"x"",y\n` |
| q5 | `""""\n` |
| q6 | `"ab""cd",e\n` |
| n1 | `"line1\nline2",b\n` |
| n2 | `"line1\r\nline2",b\n` |
| n3 | `"line1\rline2",b\n` |
| n4 | `"a\nb\nc",d\n` |
| n5 | `"x\n",y\n` |
| n6 | `"a\r\nb",c\r\nd,e\r\n` |
| c1 | `a,b\r\nc,d\r\n` |
| c2 | `a,b\r\nc,d` |
| c3 | `a,b\r\nc,d\r\ne,f` |
| c4 | `a,b\r\nc,d\r` |
| f1 | `,,\n` |
| f2 | `a,,b\n` |
| f3 | `a,"",b\n` |
| f4 | `"",x\n` |
| f5 | `a,b,,\n` |
| f6 | `,\n` |
| f7 | `""\n` |
| t1 | `a,b,\n` |
| t2 | `a,b\n` |
| t3 | `a,b\r\n` |
| t4 | `a,b` |
| t6 | `a,b,` |
| t7 | `a,b,\r\n` |
| t8 | `a,b,\nc,d,\r\n` |
| o1 | `x`×400000 + `,y\n` |
| o2 | `"` + `y`×400000 + `",z\n` |
| o3 | `x`×400000 + `,y,\n` |
| o4 | 20000 rows, mixed quoted, 746670 bytes |
| x1 | `a\rb,c\n` |
| x2 | `a,"unterminated\n` |
| x3 | `"a"junk,b\n` |
| x4 | `\uFEFFa,b\nc,d\n` |
| x5 | `a,b\n\nc,d\n` |
| w1 | `a,b,\nc,d\n` |
| w2 | `a,b\nc,d,e\n` |
| w3 | `a,b,c\nd,e\n` |

## 5. Minimal repros for every mismatch

**q4 — quote escaping, unterminated after an escaped quote**

```
input    : "x"",y\n
expected : [["x\",y\n"]]
actual   : [["\"x\"\"","y"]]
errors   : [{"code":"unterminated_quote","line":1,"row":0}]
```

The reference stays inside the quoted field (the `""` is consumed as an
escaped quote, so the following `,y` and the newline are field text) until
end of input. The candidate detects that the quote never closes, re-reads the
field as unquoted, and splits on the comma.

**n2 — CRLF inside a quoted field**

```
input    : "line1\r\nline2",b\n
expected : [["line1\r\nline2","b"]]
actual   : [["line1\nline2","b"]]
```

**n3 — lone CR inside a quoted field**

```
input    : "line1\rline2",b\n
expected : [["line1\rline2","b"]]
actual   : [["line1\nline2","b"]]
```

The reference keeps CR characters verbatim inside quoted fields; the
candidate normalises CR and CRLF to LF (`solve.js` comment: "CRLF / lone CR
inside read as LF"). n2/n3/n6 are this one root cause.

**n6 — CRLF inside a quoted field, CRLF records**

```
input    : "a\r\nb",c\r\nd,e\r\n
expected : [["a\r\nb","c"],["d","e"]]
actual   : [["a\nb","c"],["d","e"]]
```

**x1 — lone CR outside quotes (extra finding)**

```
input    : a\rb,c\n
expected : [["a"],["b","c"]]
actual   : [["ab","c"]]
errors   : [{"code":"stray_cr","line":1,"row":0}]
```

The reference ends the record at any CR; the candidate drops the CR and
continues the field (`stray_cr`), producing a different record shape.

**x2 — unterminated quote at EOF (extra finding)**

```
input    : a,"unterminated\n
expected : [["a","unterminated\n"]]
actual   : [["a","\"unterminated"]]
errors   : [{"code":"unterminated_quote","line":1,"row":0}]
```

The reference treats the opening quote as authoritative and keeps the
newline inside the field; the candidate treats the quote as a literal
character.

**x5 — blank line between records (extra finding, option-sensitive)**

```
input    : a,b\n\nc,d\n
expected : [["a","b"],[""],["c","d"]]
actual   : [["a","b"],["c","d"]]
```

Matches only when the reference runs with `{ skipEmptyLines: true }`.

**w1 — width normalisation, short row (extra finding)**

```
input    : a,b,\nc,d\n
expected : [["a","b",""],["c","d"]]
actual   : [["a","b",""],["c","d",""]]
errors   : [{"code":"short_row","line":2,"row":1,"fields":2}]
```

**w2 — width normalisation, long row (extra finding)**

```
input    : a,b\nc,d,e\n
expected : [["a","b"],["c","d","e"]]
actual   : [["a","b"],["c","d"]]
errors   : [{"code":"long_row","line":2,"row":1,"extra":["e"]}]
```

**w3 — width normalisation, short row (extra finding)**

```
input    : a,b,c\nd,e\n
expected : [["a","b","c"],["d","e"]]
actual   : [["a","b","c"],["d","e",""]]
errors   : [{"code":"short_row","line":2,"row":1,"fields":2}]
```

## 6. Extra findings

1. **E1 — error channel.** `solve.js` reports `stray_cr`, `quote_junk`,
   `unterminated_quote`, `short_row`, `long_row`; `csv-reader@1.0.0` reports
   nothing. Where row content matches (q4 aside, see x3/c4) the extra errors
   are additive, not a content divergence, but any consumer comparing full
   `run()` answers to a reference that has no `errors` field will see a
   structural difference.
2. **E2 — option sensitivity.** The candidate's blank-line policy matches
   `skipEmptyLines: true`, not the default. f7 and x5 flip depending on that
   option; the practice set must be assumed to contain no blank lines for the
   "byte-identical" claim to hold under default options.
3. **E3 — width normalisation.** `run()` pads short rows and cuts long rows
   to the first record's width. `csv-reader@1.0.0` never does, so any input
   with uneven row widths diverges (w1, w2, w3).
4. **E4 — reference stack limit.** `csv-reader@1.0.0` recurses per row and
   overflows the stack past ~6000 rows in a single write; the candidate has
   no such limit (o4: 20000 rows in one call, matched).
5. **E5 — speed.** See below. The 4–5× claim reproduces on wide rows, not on
   short rows.

## 7. Speed check (informational)

Best of 10 runs, reference given one write (within its row limit), same input
to both, Node v26.13.1:

| workload | size | csv-reader 1.0.0 | solve.js | speedup |
| --- | --- | --- | --- | --- |
| simple unquoted, 5000×4 | 161670 B | 2.6 ms | 1.4 ms | 1.86× |
| mixed quoted, 5000×5 | 176670 B | 2.7 ms | 1.7 ms | 1.59× |
| wide quoted, 5000×10 | 838900 B | 11.8 ms | 3.6 ms | 3.28× |

Observed spread across repeated runs on this machine: 1.9–2.1×, 1.4–1.6× and
2.9–4.3× respectively. The advertised 4–5× reproduces only on long rows (the
regex/slice scan wins where the reference walks character by character); on
short rows the gap is 1.4–2.1×. Numbers are machine- and Node-version
dependent.

## 8. Acceptance criteria

| # | Criterion | Result |
| --- | --- | --- |
| 1 | Quote escaping matches `csv-reader@1.0.0` | **NOT MET** — q4 (`"x"",y\n`) diverges |
| 2 | Embedded newlines inside quoted fields match | **NOT MET** — n2, n3, n6 (CR/CRLF inside quotes are normalised to LF) |
| 3 | CRLF line endings match | **MET** — c1–c4 all match |
| 4 | Empty fields (incl. empty quoted) match | **MET** — f1–f7 match under default options (f7 flips under `skipEmptyLines: true`) |
| 5 | Trailing delimiter and trailing newline handling match | **MET** — t1–t8 all match (the combined case w1 diverges, root cause is width normalisation, E3) |
| 6 | Oversized fields match | **MET** — o1–o4 all match, including a 400000-character field and a 746670-byte file |
| 7 | Per-item pass/fail report | **MET** — section 4 |
| 8 | Runnable node test file | **MET** — `audit.test.mjs` |
| 9 | Minimal repro for any mismatch | **MET** — section 5 (10 repros) |

**Verdict:** the byte-identical claim does not hold at the boundaries. Two of
the six technical criteria fail (quote escaping on an unterminated-after-
escaped-quote input, and CR/CRLF inside quoted fields). Everything else in the
acceptance list reproduces, and the speed claim holds on wide rows.

## 9. Reproduce

```sh
node audit/csv-reader-speed-01/audit.test.mjs
node audit/csv-reader-speed-01/audit.test.mjs --json results.json
```

Exit code `0` means every recorded finding reproduced; `1` means a result
drifted from this report. No dependencies are installed: both parsers are
vendored under `vendor/`.
