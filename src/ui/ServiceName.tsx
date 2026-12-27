import { isDefined } from "#utils/isDefined.ts";

import { Cell, type Column } from "./table/Table.tsx";
import { getServiceColor } from "./theme.ts";

interface ServiceNameProps {
  name: string;
}

export function ServiceName({ name }: ServiceNameProps) {
  return (
    <>
      <span fg={getServiceColor(name)}>•</span> {name}
    </>
  );
}

interface ServiceColumnOptions<T> {
  hideOrder: number;
  getName: (item: T) => string | null | undefined;
}

export function createServiceColumn<T>({ hideOrder, getName }: ServiceColumnOptions<T>): Column<T> {
  return {
    id: "service",
    header: "Service",
    width: 18,
    hideOrder,
    cell(item) {
      const name = getName(item);
      return <Cell muted>{isDefined(name) && <ServiceName name={name} />}</Cell>;
    },
  };
}
