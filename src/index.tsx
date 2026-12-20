import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@/components/theme-provider";
import { Header } from "@/layout/header";
import { Footer } from "@/layout/footer";
import { Main } from "@/layout/main";

import "@/assets/base.css";
import "@/assets/custom.css";
import "@/assets/main.css";
import { BrowserRouter } from "react-router";

createRoot(document.body).render(
  <StrictMode>
    <ThemeProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Header />
        <Main />
        <Footer />
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);
