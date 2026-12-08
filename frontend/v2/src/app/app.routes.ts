import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth/guards';

/** Mismas rutas que la V1 (los correos enlazan /seguimiento/<id>/formulario/). */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión · MigrAlert',
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'acceso-denegado',
    title: 'Acceso restringido · MigrAlert',
    loadComponent: () => import('./features/acceso-denegado/acceso-denegado.page').then((m) => m.AccesoDenegadoPage),
  },
  {
    path: '',
    loadComponent: () => import('./layout/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Geovisor de anomalías · MigrAlert',
        canActivate: [authGuard],
        loadComponent: () => import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        // Pública en la V1 (enlaces de correo): se mantiene sin guard
        path: 'formulario-fase2',
        title: 'Formulario Fase 2 · MigrAlert',
        loadComponent: () => import('./features/formulario-fase2/formulario-fase2.page').then((m) => m.FormularioFase2Page),
      },
      {
        path: 'formulario-fase2/:codigoPuesto',
        title: 'Formulario Fase 2 · MigrAlert',
        loadComponent: () => import('./features/formulario-fase2/formulario-fase2.page').then((m) => m.FormularioFase2Page),
      },
      {
        path: 'formulario-fase2-exito/:id',
        title: 'Registro completado · MigrAlert',
        loadComponent: () => import('./features/formulario-fase2/formulario-exito.page').then((m) => m.FormularioExitoPage),
      },
      {
        path: 'seguimiento/:seguimientoId/formulario',
        title: 'Formulario desde seguimiento · MigrAlert',
        canActivate: [authGuard],
        loadComponent: () => import('./features/formulario-fase2/formulario-fase2.page').then((m) => m.FormularioFase2Page),
      },
      {
        path: 'seguimiento-anomalias',
        title: 'Seguimiento de anomalías · MigrAlert',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/seguimiento/seguimiento.page').then((m) => m.SeguimientoPage),
      },
      {
        path: 'reporte-anomalias',
        title: 'Reporte de anomalías · MigrAlert',
        canActivate: [authGuard, adminGuard],
        loadComponent: () => import('./features/reporte/reporte.page').then((m) => m.ReportePage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
