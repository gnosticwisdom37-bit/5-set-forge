import { HashRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { ThemeProvider } from "./lib/theme";
import Layout from "./components/Layout";
import UpdateBanner from "./components/UpdateBanner";
import Dashboard from "./pages/Dashboard";
import LiveSession from "./pages/LiveSession";
import Progress from "./pages/Progress";
import Achievements from "./pages/Achievements";
import Settings from "./pages/Settings";
import "./App.css";

function App() {
  return (
    <ThemeProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="/session" element={<LiveSession />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/achievements" element={<Achievements />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
      </HashRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          unstyled: true,
          classNames: { toast: "" },
        }}
      />
      <UpdateBanner />
    </ThemeProvider>
  );
}

export default App;
