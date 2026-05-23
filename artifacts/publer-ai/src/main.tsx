import { createRoot } from "react-dom/client";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";

const apiUrl = import.meta.env.VITE_API_URL ?? "";
setBaseUrl(apiUrl || null);
setAuthTokenGetter(() => localStorage.getItem("publer_ai_token"));

createRoot(document.getElementById("root")!).render(<App />);
