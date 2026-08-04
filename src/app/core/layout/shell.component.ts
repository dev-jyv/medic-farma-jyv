import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { MenuModule } from 'primeng/menu';
import { ToastModule } from 'primeng/toast';
import { MenuItem } from 'primeng/api';
import { AuthService } from '../auth/auth.service';
import { NAV_ITEMS } from './nav.config';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ButtonModule,
    DrawerModule,
    MenuModule,
    ToastModule,
  ],
  templateUrl: './shell.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly mobileNavOpen = signal(false);
  readonly displayName = this.auth.displayName;
  readonly roleName = this.auth.roleName;

  readonly navItems = computed(() =>
    NAV_ITEMS.filter((item) => this.auth.can(item.area, item.level ?? 'read')),
  );

  readonly userMenu: MenuItem[] = [
    {
      label: 'Cerrar sesión',
      icon: 'pi pi-sign-out',
      command: () => void this.signOut(),
    },
  ];

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  private async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/login']);
  }
}
