import { serviceColor } from "./theme.ts";

interface Props {
  name: string;
}

export function ServiceName({ name }: Props) {
  return (
    <>
      <span fg={serviceColor(name)}>•</span> {name}
    </>
  );
}
