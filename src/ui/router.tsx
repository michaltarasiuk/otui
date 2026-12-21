import { createContext, use } from "react";

import { isDefined } from "#utils/isDefined.ts";

export interface RouteRegistry {}

export type Route = RouteRegistry["route"];

type PageName = Route["page"];

type RouteOf<Name extends PageName> = Extract<Route, { page: Name }>;

export interface Router {
  push: (route: Route) => void;
  replace: (route: Route) => void;
  back: () => void;
}

export const RouterContext = createContext<Router | undefined>(undefined);

export function useRouter() {
  const router = use(RouterContext);
  if (!isDefined(router)) {
    throw new Error("useRouter must be used within a RouterContext");
  }
  return router;
}

interface Page {
  route: Route;
  canGoBack: boolean;
}

export const PageContext = createContext<Page | undefined>(undefined);

function usePage() {
  const page = use(PageContext);
  if (!isDefined(page)) {
    throw new Error("Route hooks must be used within a page");
  }
  return page;
}

function isRouteOf<Name extends PageName>(route: Route, name: Name): route is RouteOf<Name> {
  return route.page === name;
}

export function useRoute<Name extends PageName>(name: Name) {
  const { route } = usePage();
  const { page } = route;
  if (!isRouteOf(route, name)) {
    throw new Error(`Expected the ${name} page, but the page is ${page}`);
  }
  return route;
}

export function useCanGoBack() {
  return usePage().canGoBack;
}
