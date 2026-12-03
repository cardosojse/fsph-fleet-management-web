import {
  TripRequestsPage,
  SchedulingPage,
  SvoRequestsPage,
  SvoTeamsPage,
  SvoShiftsPage,
  PermissionsPage,
  VehiclesPage,
  DriversPage,
  FleetImportPage,
} from './management-pages';

import type { RouteObject } from 'react-router-dom';
import { createBrowserRouter, Navigate } from 'react-router-dom';

import { ManagementLayout, Access } from '@/shared/components/ManagementLayout';

import { HomePage } from '@/features/home/HomePage';
import { Loading } from '@/shared/components/ApiFeedback';
import { NotFoundPage } from '@/shared/components/NotFoundPage';

export const routes: RouteObject[] = [
  {
    element: <ManagementLayout />,
    children: [
      { path: '/importacao', element: <FleetImportPage /> },
      {
        path: '/solicitacoes',
        element: (
          <Access permission="TRIP_REQUESTS_WRITE">
            <TripRequestsPage />
          </Access>
        ),
      },
      {
        path: '/agendamentos',
        element: (
          <Access permission="TRIP_REQUESTS_MANAGE">
            <SchedulingPage />
          </Access>
        ),
      },
      {
        path: '/svo/solicitacoes',
        element: (
          <Access permission="SVO_REQUESTS_WRITE">
            <SvoRequestsPage />
          </Access>
        ),
      },
      {
        path: '/svo/solicitacoes/nova',
        element: (
          <Access permission="SVO_REQUESTS_WRITE">
            <SvoRequestsPage key="create" create />
          </Access>
        ),
      },
      {
        path: '/svo/triagem',
        element: (
          <Access permission="SVO_REQUESTS_READ">
            <SvoRequestsPage key="triage" triage />
          </Access>
        ),
      },
      {
        path: '/svo/equipes',
        element: (
          <Access permission="SVO_TEAMS_READ">
            <SvoTeamsPage />
          </Access>
        ),
      },
      {
        path: '/svo/plantoes',
        element: (
          <Access permission="SVO_SHIFTS_READ">
            <SvoShiftsPage />
          </Access>
        ),
      },
      { path: '/transporte/*', element: <Navigate to="/solicitacoes" replace /> },
      { path: '/transportes/*', element: <Navigate to="/solicitacoes" replace /> },
      {
        path: '/permissoes',
        element: (
          <Access permission="PERMISSIONS_READ">
            <PermissionsPage />
          </Access>
        ),
      },
      {
        path: '/veiculos',
        element: (
          <Access permission="VEHICLES_READ">
            <VehiclesPage />
          </Access>
        ),
      },
      {
        path: '/motoristas',
        element: (
          <Access permission="DRIVERS_READ">
            <DriversPage />
          </Access>
        ),
      },
    ],
  },
  { path: '/solicitacoes/nova', element: <Navigate to="/solicitacoes" replace /> },
  { path: '/analise-agendamento', element: <Navigate to="/agendamentos" replace /> },
  { path: '/atendimento-svo', element: <Navigate to="/svo/triagem" replace /> },
  {
    path: '/login',
    hydrateFallbackElement: <Loading />,
    lazy: async () => ({ Component: (await import('@/features/auth/LoginPage')).LoginPage }),
  },
  {
    path: '/relatorios',
    hydrateFallbackElement: <Loading />,
    lazy: async () => ({
      Component: (await import('@/features/reports/ReportsRoute')).ReportsRoute,
    }),
  },
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
];

export const router = createBrowserRouter(routes);
