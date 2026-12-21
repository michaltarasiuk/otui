import { Description, DetailsHeader, Subtitle, Line, Info, Title } from "#ui/Details.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
import { formatCount } from "#utils/format.ts";
import { isDefined } from "#utils/isDefined.ts";

import { type Metric, temporalityLabel, typeLabel } from "./metric.ts";

interface MetricHeaderProps {
  metric: Metric;
  seriesCount: number;
}

export function MetricHeader({ metric, seriesCount }: MetricHeaderProps) {
  const temporality = temporalityLabel(metric);

  return (
    <>
      <DetailsHeader>
        <Title>{metric.name}</Title>
        <Subtitle>{typeLabel(metric.type)}</Subtitle>
      </DetailsHeader>
      <Line>
        {isDefined(metric.service_name) && (
          <Info>
            <ServiceName name={metric.service_name} />
          </Info>
        )}
        {metric.unit !== "" && <Info>unit {metric.unit}</Info>}
        {isDefined(temporality) && <Info>{temporality}</Info>}
        <Info>{formatCount(seriesCount, "series", "series")}</Info>
      </Line>
      {metric.description !== "" && <Description>{metric.description}</Description>}
    </>
  );
}
