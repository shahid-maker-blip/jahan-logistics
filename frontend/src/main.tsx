
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import App from "./App";
import { LoginPage, SignupPage } from "./pages/AuthPages";
import CustomerDashboard from "./pages/CustomerDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import ChangePasswordPage from "./pages/ChangePassword";
import {
  AboutPage,
  ServicesPage,
  ServiceDetailPage,
  ContactPage,
} from "./pages/PublicPages";

import {
  ForgotPasswordPage,
  TokenActionPage,
  VerifyRequestPage,
} from "./pages/AccountActions";

import SceneBackdrop from "./scene/SceneBackdrop";

import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SceneBackdrop />
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:serviceSlug" element={<ServiceDetailPage />} />
        <Route path="/contact" element={<ContactPage />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />

        <Route path="/dashboard" element={<CustomerDashboard />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />

        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route
          path="/reset-password"
          element={<TokenActionPage kind="reset" />}
        />

        <Route
          path="/verify-email"
          element={<TokenActionPage kind="verify" />}
        />
        <Route path="/verify-request" element={<VerifyRequestPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
