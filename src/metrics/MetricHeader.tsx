import { Description, DetailsHeader, Subtitle, InfoRow, InfoText, Title } from "#ui/Details.tsx";
import { ServiceName } from "#ui/ServiceName.tsx";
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
      <DetailsHeader>
        <Title>{metric.name}</Title>
        <Subtitle>{getTypeLabel(metric.type)}</Subtitle>
      </DetailsHeader>
      <InfoRow>
        {isDefined(metric.service_name) && (
          <InfoText>
            <ServiceName name={metric.service_name} />
          </InfoText>
        )}
        {metric.unit !== "" && <InfoText>unit {metric.unit}</InfoText>}
        {isDefined(temporality) && <InfoText>{temporality}</InfoText>}
        <InfoText>{formatCount(seriesCount, "series", "series")}</InfoText>
      </InfoRow>
      {metric.description !== "" && <Description>{metric.description}</Description>}
    </>
  );
}
