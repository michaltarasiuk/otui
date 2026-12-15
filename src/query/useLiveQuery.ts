import {
  type QueryKey,
  useSuspenseQuery,
  type UseSuspenseQueryOptions,
} from "@tanstack/react-query";

import { isDefined } from "#utils/isDefined.ts";

export function useLiveQuery<T, K extends QueryKey>(
  options: UseSuspenseQueryOptions<T, Error, T, K>,
) {
  const result = useSuspenseQuery(options);
  if (isDefined(result.error) && !result.isFetching) {
    throw result.error;
  }
  return result.data;
}
