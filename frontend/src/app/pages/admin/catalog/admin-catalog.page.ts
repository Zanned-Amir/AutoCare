import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { problemMessage } from '@core/api/api';
import { AuthStore } from '@core/auth/auth.store';
import { AutoServiceForm } from '@features/catalog/components/auto-service-form';
import { serviceIcon } from '@features/catalog/catalog.icons';
import { CatalogPermissions } from '@features/catalog/catalog.permissions';
import { CatalogFiltersStore } from '@features/catalog/catalog-filters.store';
import {
  injectAutoServiceActivationMutation,
  injectAutoServiceSearchQuery,
} from '@features/catalog/catalog.queries';
import { AutoService } from '@features/catalog/catalog.types';
import { injectProviderCountsQuery } from '@features/providers/providers.queries';
import {
  Badge,
  Button,
  Card,
  FilterGroup,
  FilterToolbar,
  FilterValues,
  Icon,
  IconName,
  Modal,
  Spinner,
  EmptyState,
  RowMenu,
  BulkBar,
  BulkNotice,
  BulkRunner,
  CheckAll,
  CheckRow,
  ConfirmDialog,
  injectSelection,
  plural,
} from '@shared/ui';
import { AdminPageHeader } from '@layouts/backoffice/admin-page-header';

@Component({
  selector: 'app-admin-catalog-page',
  imports: [
    BulkBar,
    BulkNotice,
    CheckAll,
    CheckRow,
    ConfirmDialog,
    RowMenu,
    EmptyState,
    AdminPageHeader,
    AutoServiceForm,
    Badge,
    Button,
    Card,
    FilterToolbar,
    Icon,
    Modal,
    Spinner,
  ],
  providers: [CatalogFiltersStore],
  template: `
    <app-admin-page-header
      title="Services automobiles"
      subtitle="Les services que les garages peuvent proposer. Un service désactivé disparaît de la recherche et des nouvelles demandes."
    >
      @if (canManage()) {
        <button appButton actions type="button" (click)="editing.set('new')">
          Nouveau service
        </button>
      }
    </app-admin-page-header>
    <div class="px-4 py-5 md:px-8 md:py-8">
      <app-modal
        [title]="editing() === 'new' ? 'Nouveau service' : 'Modifier le service'"
        [open]="editing() !== null"
        (closed)="editing.set(null)"
      >
        @if (editing(); as current) {
          <app-auto-service-form
            [service]="current === 'new' ? null : current"
            (saved)="editing.set(null)"
            (cancelled)="editing.set(null)"
          />
        }
      </app-modal>

      @if (actionError(); as message) {
        <p class="mb-4 rounded-control bg-error-subtle px-3 py-2 text-body-sm text-error">
          {{ message }}
        </p>
      }

      <app-filter-toolbar
        class="block"
        searchPlaceholder="Rechercher un service"
        [search]="filters.q()"
        [groups]="filterGroups"
        [values]="{ status: statusValue() }"
        [sortOptions]="sortOptions"
        [sort]="filters.sort()"
        [canReset]="!!filters.q() || filters.active() !== null || filters.sort() !== 'name,asc'"
        (searchChange)="filters.setQuery($event)"
        (filtersChange)="applyFilters($event)"
        (sortChange)="filters.setSort($event)"
        (resetAll)="filters.reset()"
      />

      <app-confirm-dialog
        [open]="bulkDeactivating()"
        tone="danger"
        icon="wrench"
        [title]="'Désactiver ' + plural(toDeactivate().length, 'service') + ' ?'"
        description="Ils quittent le catalogue et la recherche. Les offres et les demandes en cours restent."
        confirmLabel="Désactiver"
        [busy]="bulk.busy()"
        (confirmed)="bulkSetActive(false)"
        (cancelled)="bulkDeactivating.set(false)"
      />
      <div class="mt-4"><app-bulk-notice [runner]="bulk" /></div>
      <app-card class="overflow-hidden p-0">
        @if (services.isPending()) {
          <div class="p-6"><app-spinner /></div>
        } @else if (services.data(); as page) {
          @if (page.content.length) {
            <table class="ac-table">
              <thead>
                <tr>
                  @if (canManage()) {
                    <th class="ac-cell-check"><input [appCheckAll]="selection" /></th>
                  }
                  <th>Service</th>
                  <th>Prestataires</th>
                  <th>Statut</th>
                  <th class="ac-cell-end"><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                @for (service of page.content; track service.id) {
                  <tr [class.is-selected]="selection.has(service)">
                    @if (canManage()) {
                      <td class="ac-cell-check">
                        <input [appCheckRow]="selection" [row]="service" [label]="service.name" />
                      </td>
                    }
                    <td>
                      <div class="flex items-center gap-3">
                        <span
                          class="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary"
                          ><svg appIcon [name]="icon(service)" class="size-[18px]"></svg
                        ></span>
                        <div class="min-w-0">
                          <p class="text-label text-foreground">{{ service.name }}</p>
                          <p class="text-caption text-foreground-muted">
                            {{ service.description }}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td class="tabular-nums">
                      {{ providerCount(service.id) }}<span class="md:hidden"> prestataire(s)</span>
                    </td>
                    <td>
                      <app-badge [tone]="service.active ? 'success' : 'neutral'">
                        {{ service.active ? 'Actif' : 'Inactif' }}
                      </app-badge>
                    </td>
                    <td class="ac-cell-end">
                      @if (canManage()) {
                        <app-row-menu [label]="'Actions pour ' + service.name">
                          <button type="button" (click)="editing.set(service)">Modifier</button>
                          <button
                            type="button"
                            [class.danger]="service.active"
                            [disabled]="activation.isPending()"
                            (click)="setActive(service, !service.active)"
                          >
                            {{ service.active ? 'Désactiver' : 'Réactiver' }}
                          </button>
                        </app-row-menu>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <app-empty-state
              image="empty-search"
              size="sm"
              title="Aucun service"
              description="Aucun service ne correspond à cette recherche."
            />
          }
        }
      </app-card>
      <app-bulk-bar [count]="selection.count()" (cleared)="selection.clear()">
        @if (toActivate().length) {
          <button
            type="button"
            class="ac-bulk-button"
            [disabled]="bulk.busy()"
            (click)="bulkSetActive(true)"
          >
            Réactiver ({{ toActivate().length }})
          </button>
        }
        @if (toDeactivate().length) {
          <button
            type="button"
            class="ac-bulk-button danger"
            [disabled]="bulk.busy()"
            (click)="bulkDeactivating.set(true)"
          >
            Désactiver ({{ toDeactivate().length }})
          </button>
        }
      </app-bulk-bar>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCatalogPage {
  protected readonly filters = inject(CatalogFiltersStore);
  protected readonly services = injectAutoServiceSearchQuery(() => ({
    q: this.filters.q(),
    page: this.filters.page(),
    size: this.filters.size(),
    active: this.filters.active(),
    sort: this.filters.sort(),
  }));
  protected readonly filterGroups: FilterGroup[] = [
    {
      key: 'status',
      label: 'Statut',
      options: [
        { value: 'active', label: 'Actif' },
        { value: 'inactive', label: 'Désactivé' },
      ],
    },
  ];
  protected readonly sortOptions = [
    { value: 'name,asc', label: 'Nom (A → Z)' },
    { value: 'name,desc', label: 'Nom (Z → A)' },
    { value: 'createdAt,desc', label: 'Plus récents' },
  ];

  protected statusValue(): string | null {
    const active = this.filters.active();
    return active === null ? null : active ? 'active' : 'inactive';
  }

  protected applyFilters(values: FilterValues): void {
    this.filters.setActive(values['status'] ? values['status'] === 'active' : null);
  }
  protected readonly editing = signal<AutoService | 'new' | null>(null);
  private readonly auth = inject(AuthStore);
  protected readonly providerCounts = injectProviderCountsQuery();
  protected readonly activation = injectAutoServiceActivationMutation();
  protected readonly actionError = signal<string | null>(null);
  protected readonly selection = injectSelection(
    () => this.services.data()?.content,
    (service: AutoService) => service.id,
  );
  protected readonly toActivate = computed(() =>
    this.selection.items().filter((service) => !service.active),
  );
  protected readonly toDeactivate = computed(() =>
    this.selection.items().filter((service) => service.active),
  );
  protected readonly bulk = new BulkRunner();
  protected readonly bulkDeactivating = signal(false);
  protected readonly plural = plural;

  protected bulkSetActive(active: boolean): void {
    void this.bulk
      .run(
        this.selection,
        active ? this.toActivate() : this.toDeactivate(),
        (service) => this.activation.mutateAsync({ id: service.id, active }),
        (n) =>
          active
            ? plural(n, 'service réactivé', 'services réactivés')
            : plural(n, 'service désactivé', 'services désactivés'),
      )
      .then(() => this.bulkDeactivating.set(false));
  }

  protected icon(service: AutoService): IconName {
    return serviceIcon(service.name, service.icon);
  }

  protected canManage(): boolean {
    return this.auth.can(CatalogPermissions.SERVICE_MANAGE);
  }

  protected providerCount(serviceId: string): number {
    return this.providerCounts.data()?.[serviceId] ?? 0;
  }

  /** A deactivated service leaves the catalog and search; offers and running requests stay. */
  protected setActive(service: AutoService, active: boolean): void {
    this.actionError.set(null);
    this.activation.mutate(
      { id: service.id, active },
      { onError: (error) => this.actionError.set(problemMessage(error, 'Action impossible')) },
    );
  }
}
