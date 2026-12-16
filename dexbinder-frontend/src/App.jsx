import { Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import routeConfig from "./routes/routeConfig";
import PrivateRoute from "./routes/PrivateRoute";
import PublicRoute from "./routes/PublicRoute";

const GUARDS = { private: PrivateRoute, public: PublicRoute };

export default function App() {
  return (
    <>
      <ToastContainer position="bottom-right" autoClose={3000} theme="colored" />
      <Suspense fallback={<p>Loading…</p>}>
        <Routes>
          {routeConfig.map(({ path, element: Page, layout }) => {
            const Guard = GUARDS[layout];
            const page = <Page />;
            return <Route key={path} path={path} element={Guard ? <Guard>{page}</Guard> : page} />;
          })}
        </Routes>
      </Suspense>
    </>
  );
}
