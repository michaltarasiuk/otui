import { createContext, use } from "react";

import { isDefined } from "#utils/isDefined.ts";

export interface RouteRegistry {}

export type Route = RouteRegistry["route"];

export interface Router {
  push: (route: Route) => void;
  replace: (route: Route) => void;
  back: () => void;
}

export const RouterContext = createContext<Router | undefined>(undefined);

export function useRouter() {
  const router = use(RouterContext);
  if (!isDefined(router)) {
    throw new Error("useRouter must be used within a RouterContext provider");
  }
  return router;
}

export const CanGoBackContext = createContext(false);

export function useCanGoBack() {
  return use(CanGoBackContext);
}
