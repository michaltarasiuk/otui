import { useQuery } from "@tanstack/react-query";

import { useConnection } from "#query/ConnectionContext.ts";
import type { ReceiverCounters } from "#receiver/receiverData.ts";
import { receiverCountersOptions } from "#receiver/receiverQueries.ts";
import { useAvailableSize } from "#ui/AvailableSizeContext.tsx";
import { useIsPaused } from "#ui/keys/PauseKey.tsx";
import { THEME } from "#ui/theme.ts";
import { formatCount, formatTimeAgo } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

const SEPARATOR = " · ";
const PAUSED = `paused${SEPARATOR}`;

function formatReceived({ total_rows, last_received_age_ms }: ReceiverCounters) {
  if (total_rows === 0) {
    return "nothing received yet";
  }
  const received = `${formatCount(total_rows, "item")} received`;
  return isDefined(last_received_age_ms)
    ? `${received} ${formatTimeAgo(last_received_age_ms)}`
    : received;
}

function formatEndpoint(protocol: string, url: string) {
  return `${protocol} ${new URL(url).host}`;
}

function fitParts(parts: string[], width: number) {
  let visibleParts = parts;
  while (visibleParts.length > 1 && visibleParts.join(SEPARATOR).length > width) {
    visibleParts = visibleParts.slice(0, -1);
  }
  return visibleParts;
}

interface ReceiverStatusProps {
  httpUrl: string;
  grpcUrl: string;
  mcpUrl?: string;
}

export function ReceiverStatus({ httpUrl, grpcUrl, mcpUrl }: ReceiverStatusProps) {
  const isPaused = useIsPaused();
  const { width } = useAvailableSize();
  const connection = useConnection();
  const { data: counters, isError } = useQuery(receiverCountersOptions(connection, httpUrl));

  const parts = [
    isError
      ? "failed to load received items"
      : isDefined(counters)
        ? formatReceived(counters)
        : undefined,
    formatEndpoint("OTLP/HTTP", httpUrl),
    formatEndpoint("OTLP/gRPC", grpcUrl),
    isDefined(mcpUrl) ? formatEndpoint("MCP", mcpUrl) : undefined,
  ].filter((part) => isDefined(part));
  const statusWidth = width - (isPaused ? PAUSED.length : 0);

  return (
    <text fg={THEME.textMuted} wrapMode="none" truncate>
      {isPaused && <span fg={THEME.textWarning}>{PAUSED}</span>}
      {fitParts(parts, statusWidth).join(SEPARATOR)}
    </text>
  );
}
