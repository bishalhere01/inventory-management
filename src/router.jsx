import { createBrowserRouter, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Layout from './components/Layout';
import ProtectedRoute, { ROLES } from './components/ProtectedRoute';
import UserMaster from './pages/UserMaster';
import RMMaster from './pages/RMMaster';
import FGMaster from './pages/FGMaster';
import BOM from './pages/BOM';
import FullKitting from './pages/FullKitting';
import Stock from './pages/Stock';
import Inward from './pages/Inward';
import Issuance from './pages/Issuance';
import Dashboard from './pages/Dashboard';
import SupplierMaster from './pages/SupplierMaster';
import PurchaseOrder from './pages/PurchaseOrder';
import CategoryMaster from './pages/CategoryMaster';
import ProductionInward from './pages/ProductionInward';
import PublicScan from './pages/PublicScan';
import BatchYieldReport from './pages/BatchYieldReport';
import DateWiseOutputReport from './pages/DateWiseOutputReport';
import ProductReport from './pages/ProductReport';
import FGStock from './pages/FGStock';
import Reports from './pages/Reports';


export const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/forgot-password',
    element: <ForgotPassword />,
  },
  {
    path: '/reset-password/:token',
    element: <ResetPassword />,
  },
  {
    path: '/scan-public/:batchId?',
    element: <PublicScan />,
  },
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        index: true,
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.USER]}>
            <Dashboard />
          </ProtectedRoute>
        ),
      },
      {
        path: 'user-master',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
            <UserMaster />
          </ProtectedRoute>
        ),
      },
      {
        path: 'rm-master',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <RMMaster />
          </ProtectedRoute>
        ),
      },
      {
        path: 'supplier-master',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <SupplierMaster />
          </ProtectedRoute>
        ),
      },
      {
        path: 'inward',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <Inward />
          </ProtectedRoute>
        ),
      },
      {
        path: 'issuance',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.QR_SCAN]}>
            <Issuance />
          </ProtectedRoute>
        ),
      },
      {
        path: 'fg-master',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <FGMaster />
          </ProtectedRoute>
        ),
      },
      {
        path: 'bom',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <BOM />
          </ProtectedRoute>
        ),
      },
      {
        path: 'full-kitting',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <FullKitting />
          </ProtectedRoute>
        ),
      },
      {
        path: 'production-inward',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <ProductionInward />
          </ProtectedRoute>
        ),
      },
      {
        path: 'stock',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.USER]}>
            <Stock />
          </ProtectedRoute>
        ),
      },
      {
        path: 'fg-stock',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.USER]}>
            <FGStock />
          </ProtectedRoute>
        ),
      },
      {
        path: 'category-master',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <CategoryMaster />
          </ProtectedRoute>
        ),
      },
      {
        path: 'purchase-order',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <PurchaseOrder />
          </ProtectedRoute>
        ),
      },
      {
        path: 'batch-yield-report',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <BatchYieldReport />
          </ProtectedRoute>
        ),
      },
      {
        path: 'date-wise-output-report',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <DateWiseOutputReport />
          </ProtectedRoute>
        ),
      },
      {
        path: 'product-report',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <ProductReport />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
            <Reports />
          </ProtectedRoute>
        ),
      },
      {
        path: '*',
        element: <Navigate to="/" replace />
      }
    ],
  },
]);
