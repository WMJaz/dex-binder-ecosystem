import { lazy } from "react";

// Each page is loaded only when the user navigates to it.
const Home = lazy(() => import("../pages/Home"));
const Login = lazy(() => import("../pages/auth/Login"));
const PageNotFound = lazy(() => import("../pages/auth/PageNotFound"));

// layout: "private" needs a login, "public" is for logged-out visitors, "open" is for anyone.
const routeConfig = [
  { path: "/", element: Home, layout: "private" },
  { path: "/login", element: Login, layout: "public" },
  { path: "*", element: PageNotFound, layout: "open" },
];

export default routeConfig;
