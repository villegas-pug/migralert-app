import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { SessionService } from '../core/auth/session.service';
import { ThemeService } from '../core/ui/theme.service';
import { Dialog } from '../shared/ui/dialog';
import { PasswordDialog } from './password-dialog';

/**
 * Estructura común: header institucional, navegación según rol, tema, menú de usuario y modales
 * (perfil, cambiar contraseña, cerrar sesión). Reúne lo que en la V1 hacían base_webalertas.html y base.html.
 */
@Component({
  selector: 'ma-app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Dialog, PasswordDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'menuAbierto.set(false)', '(document:click)': 'clickFuera($event)' },
  templateUrl: './app-shell.html',
  styleUrl: './app-shell.scss',
})
export class AppShell {
  protected readonly session = inject(SessionService);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly menuRef = viewChild<ElementRef<HTMLElement>>('menu');
  protected readonly perfil = viewChild.required<Dialog>('perfil');
  protected readonly salir = viewChild.required<Dialog>('salir');
  protected readonly password = viewChild.required(PasswordDialog);

  protected readonly menuAbierto = signal(false);
  protected readonly navAbierta = signal(false);
  protected readonly tituloPagina = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.title.getTitle().split(' · ')[0]),
    ),
    { initialValue: '' },
  );

  constructor() {
    // Comprueba la sesión también en rutas públicas para mostrar el menú correcto
    this.session.comprobar().subscribe();
  }

  protected clickFuera(ev: MouseEvent): void {
    const menu = this.menuRef()?.nativeElement;
    if (menu && !menu.contains(ev.target as Node)) this.menuAbierto.set(false);
  }

  protected abrir(accion: 'perfil' | 'password' | 'salir'): void {
    this.menuAbierto.set(false);
    if (accion === 'perfil') this.perfil().abrir();
    else if (accion === 'password') this.password().abrir();
    else this.salir().abrir();
  }

  protected cerrarSesion(): void {
    this.session.logout().subscribe(() => {
      this.salir().cerrar();
      this.router.navigate(['/login']);
    });
  }
}
