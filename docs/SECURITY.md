# Security model

## Trust boundaries

Uploaded ZIPs, their filenames and bytes, custom YAML rules, stored report text and subprocess output
are untrusted. The browser is not a command authority. The host environment may contain credentials
that must never reach a child process, response or log.

## Implemented controls

- Upload and extraction limits cover archive bytes, entry count and expanded bytes.
- Extraction rejects absolute, drive, UNC and traversal paths; links, special entries, duplicate
  normalized names and corrupt archives fail closed.
- Rules reject unknown fields, path traversal, shell metacharacters, dangerous executables and
  language-incompatible commands.
- Commands use validated argument arrays with `shell=False`; timeout, output truncation and an
  environment allowlist are mandatory. API keys are not inherited.
- Sensitive scanning detects common credential patterns, private-key headers, dotenv files and
  obvious password assignment. Evidence is redacted.
- Runtime data, databases, uploads and `.env` files are ignored by Git. CI runs
  `python scripts/security_scan.py` against tracked production files.
- Containers run without root, capabilities or privilege escalation and have CPU, memory and process
  limits. Only the data volume and temporary directories are writable.

## Important limitations

The controlled subprocess runner is **not an adversarial sandbox**. Its allowlist, process controls and
workspace reduce mistakes but do not eliminate compiler/interpreter escapes, kernel attacks, local
network access or denial of service. Untrusted execution is therefore disabled by default. Only enable
it for code you trust, preferably on a disposable machine. The `network_disabled` rule flag cannot be
fully enforced by the local subprocess fallback.

The Compose backend needs an application network so nginx can reach it; this is not the same as a
per-run network-isolated Docker runner. A future DockerRunner should create a fresh container per run
with no network, read-only root filesystem, non-root UID, tight cgroup limits and guaranteed cleanup.

## Credentials

The rule-based workspaces and legacy explanation provider require no API key. Optional model
review uses a credential supplied by the visitor. The UI keeps it in page memory and previews the
destination, instructions, and selected text before each call. Do not put real keys in build
variables, Git, test fixtures, rule files, URLs, analytics, or logs.

The cloud relay accepts only supported provider IDs and validated Alibaba workspace labels.
It forwards the supplied bearer header and review messages to the selected HTTPS service.
It does not follow redirects or retry requests. Its errors omit upstream bodies and submitted
data. Operators must disable header/body capture in any additional proxies, tracing or error
reporting systems. Visitors must trust the host and chosen provider and remove private data
from the text they send. Treat review suggestions as untrusted text and verify them before use.

Skill files ship with the frontend. The module allowlist and sample-derived style labels are
checked before the UI constructs the preview. The separate style sample remains in memory.
Only fixed sentence-length, punctuation and grammatical-person descriptions enter the prompt.
Any information entered in the document or custom request is still subject to the selected scope.
The relay is stateless and cannot enforce another client's choice of prompt or consent interface.

Streaming responses suppress separate reasoning fields and omit intermediate content. Status
events and counts precede a single complete result. The browser renders suggestions as text,
validates both proposed versions independently and ignores late results from cancelled requests.
Provider-generated text can contain errors or sensitive material even after validation. Disable
request and response buffering at any extra reverse proxy and avoid automatic upstream retries.

Ollama and custom compatible APIs use a direct browser connection. Restrict allowed origins
to trusted sites and check any forwarding rules of a local model server. The website does not
make server-side requests to user-specified URLs. See [review scope and limitations](AI.md).

## Reporting a vulnerability

Do not include a live credential or private student submission in an issue. Provide a minimal synthetic
reproduction and the affected version privately to the repository owner or course staff.
