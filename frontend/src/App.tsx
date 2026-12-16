import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import AppLayout from "@/components/AppLayout";
import Landing from "@/pages/Landing";
import Pricing from "@/pages/Pricing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import { ForgotPassword, ResetPassword } from "@/pages/PasswordRecovery";
import Dashboard from "@/pages/Dashboard";
import Clients from "@/pages/Clients";
import ClientDetail from "@/pages/ClientDetail";
import Budgets from "@/pages/Budgets";
import BudgetEditor from "@/pages/BudgetEditor";
import BudgetDetail from "@/pages/BudgetDetail";
import Services from "@/pages/Services";
import Finance from "@/pages/Finance";
import Assistant from "@/pages/Assistant";
import FollowUps from "@/pages/FollowUps";
import SettingsPage from "@/pages/Settings";
import { PaymentCancel, PaymentSuccess } from "@/pages/Payment";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/precios" element={<Pricing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Register />} />
        <Route path="/recuperar-contrasena" element={<ForgotPassword />} />
        <Route path="/restablecer-contrasena" element={<ResetPassword />} />
        <Route element={<AppLayout />}>
          <Route path="/panel" element={<Dashboard />} />
          <Route path="/clientes" element={<Clients />} />
          <Route path="/clientes/:id" element={<ClientDetail />} />
          <Route path="/presupuestos" element={<Budgets />} />
          <Route path="/presupuestos/nuevo" element={<BudgetEditor key="new" />} />
          <Route path="/presupuestos/:id" element={<BudgetDetail />} />
          <Route path="/presupuestos/:id/editar" element={<BudgetEditor key="edit" />} />
          <Route path="/servicios" element={<Services />} />
          <Route path="/finanzas" element={<Finance />} />
          <Route path="/asistente" element={<Assistant />} />
          <Route path="/seguimiento" element={<FollowUps />} />
          <Route path="/ajustes" element={<SettingsPage />} />
          <Route path="/pago/exito" element={<PaymentSuccess />} />
          <Route path="/pago/cancelado" element={<PaymentCancel />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster richColors position="bottom-right" />
    </>
  );
}
