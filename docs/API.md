# HTTP API

Interactive OpenAPI documentation is available at `http://localhost:8000/docs` during backend-only
development and through the deployed API path when exposed by the chosen proxy configuration.

The original rules and submission endpoints use the following error envelope.

```json
{"error":{"code":"UNSAFE_PATH","message":"Archive path is unsafe","details":{},"request_id":"..."}}
```

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness and version information |
| GET | `/api/rewrite/formats` | Accepted file extensions and upload limit in bytes |
| POST | `/api/rewrite` | Rewrite supported sources and return a same-format attachment |
| POST | `/api/ai/review` | Relay one confirmed review request to the user's selected cloud provider |
| GET | `/api/rules` | List built-in and imported rules |
| POST | `/api/rules` | Upload and strictly validate a YAML rule |
| GET | `/api/rules/template` | Download a schema-version-1 template |
| POST | `/api/runs` | Multipart upload (`project`, `rule_id`) and create a run |
| GET | `/api/runs` | List history, newest first |
| GET | `/api/runs/{id}` | Get run stage/status metadata |
| DELETE | `/api/runs/{id}` | Delete history and attempt workspace cleanup |
| GET | `/api/runs/{id}/report` | Get the structured report |
| GET | `/api/runs/{id}/export.json` | Download JSON report |
| GET | `/api/runs/{id}/export.md` | Download Markdown report |
| POST | `/api/runs/{id}/explanation` | Request one auxiliary explanation |

## Optional model review

`POST /api/ai/review` accepts JSON and an `Authorization: Bearer <user-provided key>` header. The CodeShift UI previews the requested text, system instructions, destination and model before **every** request. The API is stateless. An independent client must obtain its own user's consent. No server-wide credential is required.

| JSON field | Meaning |
|---|---|
| `provider` | `deepseek`, `openai` or `qwen` |
| `model` | Requested model ID, up to 160 ASCII characters |
| `qwen_workspace` | Optional for `qwen` only. A workspace label and supported region such as `llm-example.cn-beijing`. The server constructs the official Alibaba Cloud hostname and path. |
| `system` | Selected CodeShift instructions, up to 12,000 characters |
| `content` | Serialized review payload, up to 80,000 characters including JSON metadata |

The raw request may not exceed 400,000 bytes. Unknown fields, URLs as routing parameters, empty bodies and invalid model IDs are rejected. Model providers receive two messages, `system` and `user`. The relay follows no redirects, never retries, and never switches providers. A browser cancellation cannot retract submitted data or guarantee a billing reversal.

**Ordinary response.** Without the streaming header the relay uses `stream=false`, a 100-second overall deadline and a 1 MiB response limit.

The result is JSON with `content` (model output), `model` and `tokens` (both optional). Clients must validate model output before use. The website accepts exact, unique, non-overlapping source spans in editable blocks only. Model replies are treated as text. Failures return a short `{"error":{"message":"..."}}` without the provider's raw response or rejected documents. HTTP 401, 402, 403, 404, 413, 422 and 429 indicate credential, account, access, model, size, input or quota problems. HTTP 502 and 504 cover incomplete data and connection failures or timeouts.

**Streaming response.** Send the exact header `Accept: text/event-stream` to request `stream=true`. Keep the same JSON request fields. Local authentication and input failures still return ordinary HTTP errors. After validation the response starts with HTTP 200, `Cache-Control: no-store` and `X-Accel-Buffering: no`. The backend allows 180 seconds, 8 MiB of decoded upstream event data and 1 MiB of UTF-8 output. Each SSE message has one JSON data object or the final `[DONE]` marker. A typical exchange follows.

```text
data: {"phase":"waiting"}

data: {"phase":"thinking"}

data: {"received":12}

data: {"result":{"content":"{\"summary\":\"已核对\",\"changes\":[],\"notes\":[]}","model":"example","tokens":82}}

data: [DONE]

```

- `waiting` acknowledges a validated request. Optional `thinking` signals the presence of a reasoning field. The relay discards that field's contents. During silence it sends an SSE comment about every 15 seconds to keep the connection open.
- Optional `received` events report cumulative Unicode character counts for the model's response text, including JSON syntax. Counts are throttled and are independent of token usage or percentage completion. The relay withholds partial output.
- Accept a single `result` followed by `[DONE]`. If the provider responds with ordinary JSON, the relay consumes that same response and wraps its result in an event. A failure after headers uses a sanitized event such as `{"error":{"status":429}}` before `[DONE]`. Discard errors, interrupted responses and unvalidated edits. Do not replay a request without renewed user consent.
- Direct connections parse OpenAI-compatible `choices[0].delta` in the browser. Users can disable streaming in the settings if the provider requires ordinary JSON.

Ollama and custom OpenAI-compatible services are reached directly by the browser. They must accept the site's origin. See the [usage and privacy guide](AI.md). The relay does not accept an arbitrary upstream URL.

## CodeShift source rewriting

`GET /api/rewrite/formats` lists `extensions` accepted for upload, the `rewritable` subset, `max_bytes` (20 MiB by default) and `max_source_bytes` (512 KiB). The catalog includes two additional fields.

- `languages` provides `name`, `extensions`, `example` (UTF-8 source text), a `refactors` array of supported structural rule IDs, and boolean `formatting`, `naming` and `block_spacing` capabilities for each source group. All groups support comment editing. The first extension is the suggested example suffix. The union of these groups equals `rewritable`.
- `filenames` maps lowercase special basenames to their parser extensions, including `makefile` to `.mk` and `cmakelists.txt` to `.cmake`. This lookup precedes case-insensitive extension matching for both single uploads and ZIP members.

The [catalog](../backend/app/services/source_languages.py) has 105 groups and 200 distinct source extensions. All 105 support comment processing, 57 support in-line formatting, 49 support optional blank lines between blocks and 13 support conservative local identifier changes and language-specific structural rules. Unsupported options are ignored per file. Assembly files with `.s` and `.asm` extensions are accepted for passthrough. The server loads bundled parsers on demand without fetching grammars at request time.

`POST /api/rewrite` accepts a multipart form.

| Field | Values | Default |
|---|---|---|
| `file` | One source or standard ZIP | Required |
| `strength` | `light`, `standard`, `deep` | `standard` |
| `naming` | Boolean, ignored for light | `true` |
| `formatting` | Boolean | `true` |
| `block_spacing` | `auto` for automatic module spacing, or a fixed minimum of 0–8 blank lines for older clients | `0` |
| `section_spacing` | Fixed minimum of 0–4 blank lines at internal section boundaries. Ignored when `block_spacing=auto` | `0` |
| `refactors` | `off`, `all` or a comma-separated list of rule IDs | `off` |
| `comment_mode` | `keep`, `shorten`, `remove` | `shorten` |
| `include_manifest` | Boolean, opts into the ZIP manifest format described below | `false` |

The web client sends `block_spacing=auto` by default at every strength, independently of `formatting`. Automatic spacing selects at most five module boundaries per file, including existing wide gaps. It aims for four blank lines between function groups and five at type, module or entry-point boundaries. It leaves ordinary loops and branches together. A script with no definition boundaries can use explicit section headings. The older numeric options remain available to API clients and keep their fixed-gap behavior. Omitting both fields disables spacing.

The service applies spacing after other edits and never shrinks an existing gap. It checks the new parse tree and tokens against the preceding pass. A failed spacing check discards only the newly added lines. Each ZIP manifest item can also include a positive `blank_lines` count or a `blank_skip` reason, independent of its overall file status.

The web client enables applicable structural rules by default. API clients opt in. Unknown rule IDs return 422. Each file uses the intersection of the requested IDs, the language catalog and the selected strength.

- Light skips structural edits.
- Standard enables `inline` (direct return), `boolean` (boolean returns), `range` (default Python range arguments), `update` (loop counter updates), `slice` (contiguous descending Verilog input slices) and `repeat` (repeated concatenation).
- Deep additionally enables `choice` (conditional returns), `guards` (nested conditions), `combine` (adjacent checks with identical early returns, evaluated left to right with short-circuiting) and `collect` (Python list comprehension).

Each source is limited to 96 non-overlapping structural edits. An edit that combines several statements is counted once. For example, `collect` may also omit default arguments if `range` is enabled. The service reparses the result and checks replacement boundaries and unchanged tokens before applying style edits. A failed check returns the original source. These checks cannot establish semantic equivalence.

Legacy booleans `comments` (shorten/keep) and `structure` (formatting) apply only if the corresponding new field is absent. Shorten drops a standalone comment line when it restates a recognized adjacent statement, and strips template prefixes from other eligible comments. It preserves line positions for recognized source-location constructs. Remove applies to ordinary comments. The service keeps recognized notices and tool directives. Uploaded code is never run by this endpoint.

The response uses `Content-Disposition: attachment` with the UTF-8 basename, `Cache-Control: no-store` and either `application/zip` or `application/octet-stream`. All files retain their original names. Treat the body as binary.

For ZIP requests with `include_manifest=true`, read the first `X-Manifest-Bytes` bytes of the `application/octet-stream` response as a UTF-8 JSON array. Each item has a relative `path`, a `status` (`changed`, `unchanged` or a fallback reason) and a `rules` object containing structural rule counts. The remaining bytes form the ZIP. `X-Output-Size` counts only these ZIP bytes. Ordinary attachments are excluded from the manifest and stay inside the ZIP. With no manifest header the entire body is the file, which preserves compatibility with previous clients.

| Response header | Meaning |
|---|---|
| `X-Rewrite-Mode` | `rules` |
| `X-Output-Size` | Exact number of output bytes |
| `X-Code-Files` | Recognized nonempty source files |
| `X-Changed-Files`, `X-Skipped-Files` | Modified files and files passed through without processing. Subtract both from the total for files checked with no changes. |
| `X-Renamed-Symbols`, `X-Edited-Comments`, `X-Spacing-Edits` | Counts of applied edits, aggregated for ZIP |
| `X-Blank-Lines` | Total number of inserted blank lines including all ZIP entries, counted separately from `X-Spacing-Edits` |
| `X-Blank-Runs` | First 301 runs, each a 1-based **output** line and count. For instance, `3:2,10:4` inserts lines 3–4 and 10–13. Empty for ZIP. |
| `X-Blank-Skip` | Single-file spacing skip reason, if any. Values are `unsupported`, `line_sensitive` or `validation`. |
| `X-Refactor-Counts` | JSON object mapping applied rule IDs to counts, aggregated across ZIP entries. Empty object if none. |
| `X-Refactor-Lines` | JSON array of pairs such as `[[3,"inline"],[9,"choice"]]` using 1-based start lines in the input. Empty array for ZIP. |
| `X-Rewrite-Reason` | Single-file fallback reason, if any. Values include `unsupported`, `limit`, `encoding`, `directive`, `syntax` and `validation`. |
| `X-Removed-Lines` | Original 1-based line numbers removed entirely, comma-separated. Limited to the first 301 deletions for the 300-row preview. Empty for ZIP responses. |
| `X-Source-Encoding` | Detected encoding for single-file comparison when available |

The parser limits tree size, depth and parse time. Each archive has a processing budget of 200 sources and 4 MiB of source bytes. Nested archives and assets pass through. Broken, encrypted, unsafe, duplicate or unsupported ZIP members fail the upload with 400. Upload, entry count and expanded-size limit failures return 413. Invalid settings and missing source files return 422.

```bash
curl -f -F file=@example.cpp -F strength=deep -F refactors=all -F comment_mode=shorten http://127.0.0.1:8000/api/rewrite -o edited.cpp
```

## Original submission checks

The `/api/runs` upload must be a ZIP and defaults to a 20 MiB request limit. Rule commands cannot be supplied in
the run request; only an already validated `rule_id` is accepted. IDs are UUIDs. A repeated ZIP creates
a new ID while retaining its content hash for comparison.

Expected status codes: 200 for reads/exports, 201 or 202 for creation, 204 for deletion, 400 for invalid
ZIP, 404 for missing resources, 409 for conflicting rule IDs/run state, 413 for request limits, 422 for
schema validation, and 500 for a redacted internal error.
