# otui

A terminal app for viewing OpenTelemetry traces, metrics, and logs.

Send it data over OTLP/HTTP or OTLP/gRPC and browse it in your terminal.

![Trace details with a span waterfall across four services and the selected span's attributes](docs/waterfall-page.png)

## Install

Install with [Homebrew](https://brew.sh) on macOS or Linux:

```shell
brew install michaltarasiuk/tap/otui
```

Or download the archive for your system from the
[latest release](https://github.com/michaltarasiuk/otui/releases/latest)
(macOS and Linux, arm64 and x64), unpack it, and run `otui`:

```shell
tar -xzf otui-darwin-arm64.tar.gz
./otui-darwin-arm64/otui
```

The first run unpacks DuckDB into `~/.cache/otui` and downloads its OTLP
extension, so it needs network access once.

To run from source instead, install [Bun](https://bun.sh):

```shell
bun install
bun run start
```

## Send telemetry

Point your OTLP exporter at `http://localhost:4318` for OTLP/HTTP or
`http://localhost:4317` for OTLP/gRPC. otui has no authentication, so it listens
only on `127.0.0.1` unless you pass `--host`.

To receive telemetry from containers, as on Linux Docker, use `--host 0.0.0.0`
and point the exporter at `host.docker.internal` or the host's address. Do this
only on a network you trust, because anyone who can reach the port can send
data.

OTLP/gRPC takes uncompressed requests only. The Collector's `otlp` exporter
compresses with gzip by default, so set `compression: none` on it, or send
over OTLP/HTTP, which takes gzip.

## Views

otui opens on Traces, and the other tabs are Metrics and Logs. The views link to
each other: a span opens its logs, and a log or an exemplar opens its trace.

### Traces

![Traces view with a chart of traces over time above the list of root traces with service, span count, errors, and duration](docs/traces-page.png)

A histogram above the list charts the traces over time in 10-second columns,
with the errors in red. `←` or `→` selects the latest column with traces and
narrows the list to it. Press them again to move to the previous or next column,
and `escape` to clear the selection.

`e` jumps to the next trace with errors, and `s` shows only traces with errors.
`o` sorts by start time, span count, error count, or duration, and `shift+o`
reverses the order. `ctrl+d` and `ctrl+u` move half a page. `/` searches trace
IDs, span names, and services.

`return` opens a trace as a span waterfall with each span's events,
attributes, links, and resource. `space` folds or unfolds the selected span's
children. `c` mutes every span off the critical path, which is the chain of
spans that sets how long the trace takes.

On the waterfall, `/` searches the trace's span names, services, IDs,
attributes, and status messages, with the same terms as the list. It mutes the
spans that don't match. `return` jumps to the first match and unfolds the spans
around it, `n` jumps to the next match, and `shift+n` to the previous one.

`e` jumps to the next span with errors. `l` opens the trace's logs, and
`shift+l` opens only the selected span's. `tab` moves into the span's links,
where `return` opens the linked trace, or selects the linked span when it is in
the same trace.

![Two traces of GET /v1/search compared span by span, with each span's self time before and after and a bar for the change, above each operation's span count and self time in both traces](docs/trace-comparison-page.png)

To see why one trace took longer than another, press `m` to mark a trace in the
list or on its waterfall. Then press `v` to compare it with the selected or open
trace. Both traces need the same root span.

The comparison pairs the spans of both traces by service, name, and place in the
tree. It shows each span's self time, which is the time its children don't
cover, so a change shows on the span that caused it. A bar grows right when a
span got slower and left when it got faster, on one scale for the whole page. A
span that only one trace has shows as added or removed. Below, a table shows
each operation's span count and self time in both traces.

`d` shows only the spans that changed, `e` jumps to the next added or removed
span, `x` swaps the traces, and `return` opens a span in the trace where it took
longer.

### Metrics

<p>
  <img src="docs/metrics-page.png" width="49%" alt="Metrics view listing each metric's type, unit, and series count, with the selected metric's attributes and resource">
  <img src="docs/series-page.png" width="49%" alt="Metric details with a series table, a value chart, and the selected series' resource and scope">
</p>

The metric list shows each metric's type, unit, and series count. A panel lists
the values each attribute takes, so you can find the attribute that creates too
many series. `o` sorts by name, series count, or last update, and `shift+o`
reverses the order. `/` searches names, descriptions, services, and attributes.

`return` opens a metric's series with their rates, last values, or
percentiles, plus the selected series' chart, histogram buckets, and
exemplars. `tab` moves into the exemplars, where `return` opens an exemplar's
trace at its span. Exemplars whose trace otui never received are marked
"not stored". `w` narrows the chart to the last 15, 5, or 1 minute, and
`shift+w` widens it again.

### Logs

![Logs view with a chart of logs over time above the severity, service, and body columns and the selected log's body, attributes, resource, and trace ID](docs/logs-page.png)

The log table has a panel for the selected log's body, attributes, resource, and
trace ID. `e` jumps to the next error, and `s` raises the minimum severity. `t`
shows only the logs in the selected log's trace. `return` opens that trace, and
`escape` there comes back to the log. `/` searches bodies, attributes, services,
and trace IDs.

A histogram above the table charts the logs over time with the errors in red.
`←` or `→` narrows the table to a column, as on Traces.

### Keys on every view

Click a tab to switch to it, or a row to select it and move the focus there. The
wheel scrolls lists.

`?` lists every key the focused page takes, including the ones the footer leaves
out. `p` pauses live updates so rows stop moving while you read them. `ctrl+l`
clears all telemetry and starts the current tab over. `y` copies the selected
trace ID, span ID, log body, or metric name. On a span, `shift+y` copies the
trace ID.

### Search

`/` searches the focused list. Besides plain text, a search takes terms that
match a span, log, or metric attribute or a resource attribute. On Traces,
each term matches single spans, so `service.name!=cart` still lists the traces
that pass through cart.

| Term                | Matches                                      | Example                          |
| ------------------- | -------------------------------------------- | -------------------------------- |
| `key=value`         | the value exactly                            | `http.route=/api/cart`           |
| `key!=value`        | a different value                            | `service.name!=cart`             |
| `>` `>=` `<` `<=`   | numbers                                      | `http.response.status_code>=500` |
| `duration` (Traces) | span duration, in `ns` `us` `ms` `s` `m` `h` | `duration>500ms`                 |

`duration` takes `ms` when you leave the unit out. Combine terms with spaces,
as in `duration>500ms http.route=/api/cart service.name=cart`.

## MCP

`otui --mcp` also serves [MCP](https://modelcontextprotocol.io) on
`http://127.0.0.1:4320/mcp`, so a coding agent can read the telemetry you
browse. Add it to Claude Code with:

```shell
claude mcp add --transport http otui http://127.0.0.1:4320/mcp
```

Each view has its tools:

- Traces: `list_traces`, `get_trace`, `get_span`, and `compare_traces`.
- Metrics: `list_metrics` and `get_metric`.
- Logs: `list_logs`.

The tools only read, and their searches take the same terms as the app's.
`get_trace` outlines the span tree with the critical path. When a trace is
large, it keeps only the critical path and the spans with errors.

The MCP server listens only on `127.0.0.1`, whatever `--host` says, and refuses
requests whose `Host` or `Origin` header names another site. It has no
authentication, so any program on your machine can read your telemetry through
it.

`--headless` runs otui without the terminal UI, for an agent that runs it in the
background. `ctrl+c` stops it.

## Configuration

otui keeps telemetry in memory for the retention period. When telemetry gets
close to the memory limit, otui drops the oldest first. When a burst arrives
faster than otui can drop old telemetry, it writes the burst to a temporary
directory for a few seconds. It removes the directory on exit.

| Flag             | Variable                 | Default     | Meaning                      |
| ---------------- | ------------------------ | ----------- | ---------------------------- |
| `--host`         | `OTUI_HOST`              | `127.0.0.1` | Address OTLP listens on      |
| `--http-port`    | `OTUI_HTTP_PORT`         | `4318`      | Port for OTLP/HTTP           |
| `--grpc-port`    | `OTUI_GRPC_PORT`         | `4317`      | Port for OTLP/gRPC           |
| `--retention`    | `OTUI_RETENTION_MINUTES` | `60`        | How long telemetry is kept   |
| `--memory-limit` | `OTUI_MEMORY_LIMIT_MB`   | `1024`      | Memory for telemetry, in MiB |
| `--mcp`          | `OTUI_MCP`               | off         | Serve MCP                    |
| `--mcp-port`     | `OTUI_MCP_PORT`          | `4320`      | Port for MCP                 |
| `--headless`     | `OTUI_HEADLESS`          | off         | Run without the terminal UI  |

A flag overrides its variable. `otui --help` lists them, and
`otui --version` prints the version.

## Development

Sample data comes from OpenTelemetry's
[`telemetrygen`](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/cmd/telemetrygen)
(`go install github.com/open-telemetry/opentelemetry-collector-contrib/cmd/telemetrygen@latest`):

```shell
bun run start        # in one terminal
bun run gen:traces   # in another (also gen:logs, gen:metrics)
```

For data from a larger system, `bun run demo:up` runs the
[OpenTelemetry Demo](https://opentelemetry.io/docs/demo/) in Docker. It is an
online shop of about 20 services in different languages, with a load generator
and feature flags that inject failures. Its collector exports everything to otui
on `OTUI_HTTP_PORT`. Docker needs about 6 GB of memory for it. Stop it with
`bun run demo:down`.

```shell
bun run check
bun run test
```

`bun run build [platform] [arch]` compiles a standalone binary into `dist/`,
for the current system by default. Pushing a `v*` tag builds every platform
and publishes a GitHub release.

### Debugging

Press the backtick key to toggle the console. It shows `console.*` output, failed
queries with their query key, and keymap warnings. The app runs in `StrictMode`.

```shell
npx react-devtools@7     # in one terminal
bun run dev:devtools     # in another: inspect the React tree and state
bun run dev:stats        # render statistics overlay
OTUI_DUMP_CAPTURES=true bun run start  # print captured output on exit
```

## How it works

An in-memory DuckDB runs the receiver from its
[`otlp` community extension](https://duckdb.org/community_extensions/extensions/otlp).
Each view queries DuckDB with SQL built from its own search and filters, and
[OpenTUI](https://opentui.com/) draws the results.

- `src/receiver/`: DuckDB instance and OTLP receiver.
- `src/traces/`, `src/metrics/`, `src/logs/`: each view's model, SQL, queries,
  and pages.
- `src/app/`: the app around the views. Context providers hold the receiver,
  pause, keys, and the marked trace. Inside them, `Shell` lays out the tab bar,
  the current page, and one footer of key hints. A reducer keeps the open pages,
  and each tab has its own stack of them. Pages under the top one stay mounted
  but hidden, so `escape` brings a page back as you left it.
- `src/mcp/`: the MCP server over the same queries.
