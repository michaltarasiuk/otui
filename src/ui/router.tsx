import { createContext, use } from "react";

import { isDefined } from "#utils/isDefined.ts";

export interface Register {}

type RegisteredLocation = Register extends { location: infer L extends { to: string } }
  ? L
  : { to: string };
type To = RegisteredLocation["to"];
type LocationOf<T extends To> = Extract<RegisteredLocation, { to: T }>;
type ParamsTo = Extract<RegisteredLocation, { params: object }>["to"];
type SearchTo = { [T in To]: "search" extends keyof LocationOf<T> ? T : never }[To];
type Params<T extends ParamsTo> = Extract<RegisteredLocation, { to: T; params: object }>["params"];
type Search<T extends SearchTo> = NonNullable<
  Extract<RegisteredLocation, { to: T; search?: object }>["search"]
>;

export type NavigateOptions = RegisteredLocation & { replace?: boolean };

export interface Router {
  navigate: (options: NavigateOptions) => void;
  history: { back: () => void };
}

export const RouterContext = createContext<Router | undefined>(undefined);

export function useRouter() {
  const router = use(RouterContext);
  if (!isDefined(router)) {
    throw new Error("useRouter must be used within a RouterProvider");
  }
  return router;
}

export function useNavigate() {
  return useRouter().navigate;
}

interface Match {
  location: RegisteredLocation;
  canGoBack: boolean;
}

export const MatchContext = createContext<Match | undefined>(undefined);

function useMatch() {
  const match = use(MatchContext);
  if (!isDefined(match)) {
    throw new Error("Route hooks must be used within a route's page");
  }
  return match;
}

function useLocation<T extends To>(from: T) {
  const { location } = useMatch();
  if (location.to !== from) {
    throw new Error(`Expected the route ${from}, but the page is ${location.to}`);
  }
  return location;
}

export function useParams<T extends ParamsTo>({ from }: { from: T }) {
  const location = useLocation(from);
  if (!("params" in location)) {
    throw new Error(`The route ${from} has no params`);
  }
  return location.params as Params<T>;
}

export function useSearch<T extends SearchTo>({ from }: { from: T }) {
  const location = useLocation(from);
  const search = "search" in location ? location.search : undefined;
  return (search ?? {}) as Search<T>;
}

export function useCanGoBack() {
  return useMatch().canGoBack;
}
