import { Header } from "#ui/Header.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { Paragraph, Text } from "#ui/Text.tsx";
import { formatCount } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type Metric, getTemporalityLabel, getTypeLabel } from "./metric.ts";

interface MetricHeaderProps {
  metric: Metric;
  seriesCount: number;
}

export function MetricHeader({ metric, seriesCount }: MetricHeaderProps) {
  const temporality = getTemporalityLabel(metric);

  return (
    <>
      <Header title={metric.name} subtitle={getTypeLabel(metric.type)}>
        {isDefined(metric.service_name) && (
          <Text>
            <ServiceName name={metric.service_name} />
          </Text>
        )}
        {metric.unit !== "" && <Text>unit {metric.unit}</Text>}
        {isDefined(temporality) && <Text>{temporality}</Text>}
        <Text>{formatCount(seriesCount, "series", "series")}</Text>
      </Header>
      {metric.description !== "" && <Paragraph>{metric.description}</Paragraph>}
    </>
  );
}
