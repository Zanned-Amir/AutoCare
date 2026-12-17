import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { problemMessage } from '@core/api/api';
import { AuthStore } from '@core/auth/auth.store';
import { injectActiveAutoServicesQuery } from '@features/catalog/catalog.queries';
import {
  Badge,
  BulkBar,
  BulkNotice,
  BulkRunner,
  Button,
  Card,
  CheckAll,
  CheckRow,
  ConfirmDialog,
  Spinner,
  RowMenu,
  injectSelection,
  plural,
} from '@shared/ui';
import { formatMoney } from '@shared/utils/money';
import { ProviderPermissions } from '../providers.permissions';
import { injectProviderServiceMutations, injectProviderServicesQuery } from '../providers.queries';
import { ProviderService } from '../providers.types';
import { ProviderServiceForm } from './provider-service-form';

/** Workspace tab: the services this provider offers, with indicative prices. */
@Component({
  selector: 'app-provider-services-panel',
  imports: [
    BulkBar,
    BulkNotice,
    CheckAll,
    CheckRow,
    ConfirmDialog,
    RowMenu,
    Badge,
    Button,
    Card,
    ProviderServiceForm,
    Spinner,
  ],
  template: `
    <app-bulk-notice [runner]="bulk" />
    <app-confirm-dialog
      [open]="bulkRemoving()"
      tone="danger"
      icon="trash"
      [title]="'Retirer ' + plural(selection.count(), 'service') + ' ?'"
      description="Ils ne seront plus proposés aux clients dans la recherche. Vous pourrez les ajouter à nouveau."
      confirmLabel="Retirer"
      [busy]="bulk.busy()"
      (confirmed)="bulkRemove()"
      (cancelled)="bulkRemoving.set(false)"
    />
    <app-card class="p-0">
      <div
        class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-5 py-4"
      >
        <div>
          <h2 class="text-h4 text-foreground">Services proposés</h2>
          <p class="text-body-sm text-foreground-secondary">
            Ce que les clients voient dans la recherche.
          </p>
        </div>
        @if (canManage() && editing() === null && availableServices().length > 0) {
          <button
            appButton
            variant="secondary"
            size="sm"
            type="button"
            (click)="editing.set('new')"
          >
            Ajouter un service
          </button>
        }
      </div>

      @if (editing() === 'new') {
        <div class="border-b border-border-subtle bg-background-subtle p-5">
          <app-provider-service-form
            [organizationId]="organizationId()"
            [availableServices]="availableServices()"
            (saved)="editing.set(null)"
            (cancelled)="editing.set(null)"
          />
        </div>
      }

      @if (actionError(); as message) {
        <p class="mx-4 mt-4 rounded-control bg-error-subtle px-3 py-2 text-body-sm text-error">
          {{ message }}
        </p>
      }

      @if (offer.isPending()) {
        <div class="p-6"><app-spinner /></div>
      } @else if (offer.isError()) {
        <p class="p-4 text-body-sm text-error">Impossible de charger vos services.</p>
      } @else {
        @if (offer.data()?.length) {
          <table class="ac-table">
            <thead>
              <tr>
                @if (canManage()) {
                  <th class="ac-cell-check"><input [appCheckAll]="selection" /></th>
                }
                <th>Service</th>
                <th>Lieu</th>
                <th class="ac-cell-end">Prix indicatif</th>
                <th class="ac-cell-end"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (service of offer.data(); track service.id) {
                <tr [class.is-selected]="selection.has(service)">
                  @if (editingId() === service.id) {
                    <td [attr.colspan]="canManage() ? 5 : 4" class="ac-cell-wide">
                      <app-provider-service-form
                        [organizationId]="organizationId()"
                        [service]="service"
                        (saved)="editing.set(null)"
                        (cancelled)="editing.set(null)"
                      />
                    </td>
                  } @else {
                    @if (canManage()) {
                      <td class="ac-cell-check">
                        <input
                          [appCheckRow]="selection"
                          [row]="service"
                          [label]="service.serviceName"
                        />
                      </td>
                    }
                    <td class="text-label text-foreground">{{ service.serviceName }}</td>
                    <td>
                      @if (service.atHome) {
                        <app-badge tone="info">À domicile</app-badge>
                      } @else {
                        <app-badge tone="neutral">Au garage</app-badge>
                      }
                    </td>
                    <td class="ac-cell-end">
                      <span class="text-price text-primary">{{
                        service.indicativePrice ? formatMoney(service.indicativePrice) : 'Sur devis'
                      }}</span>
                    </td>
                    <td class="ac-cell-end">
                      @if (confirmRemoveId() === service.id) {
                        <div class="inline-flex gap-2">
                          <button
                            appButton
                            variant="ghost"
                            size="sm"
                            type="button"
                            (click)="confirmRemoveId.set(null)"
                          >
                            Annuler
                          </button>
                          <button
                            appButton
                            variant="danger"
                            size="sm"
                            type="button"
                            (click)="remove(service)"
                          >
                            Confirmer
                          </button>
                        </div>
                      } @else if (canManage()) {
                        <app-row-menu [label]="'Actions pour ' + service.serviceName">
                          <button type="button" (click)="editing.set(service)">Modifier</button>
                          <button
                            type="button"
                            class="danger"
                            (click)="confirmRemoveId.set(service.id)"
                          >
                            Retirer
                          </button>
                        </app-row-menu>
                      }
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        } @else {
          <p class="px-5 py-6 text-body-sm text-foreground-muted">
            Aucun service pour l'instant. Ajoutez ce que vous proposez pour apparaître dans la
            recherche.
          </p>
        }
      }
    </app-card>
    <app-bulk-bar [count]="selection.count()" (cleared)="selection.clear()">
      <button
        type="button"
        class="ac-bulk-button danger"
        [disabled]="bulk.busy()"
        (click)="bulkRemoving.set(true)"
      >
        Retirer ({{ selection.count() }})
      </button>
    </app-bulk-bar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderServicesPanel {
  readonly organizationId = input.required<string>();

  protected readonly auth = inject(AuthStore);
  protected readonly formatMoney = formatMoney;
  protected readonly canManage = computed(() =>
    this.auth.canInOrganization(ProviderPermissions.SERVICE_MANAGE),
  );
  protected readonly offer = injectProviderServicesQuery(
    () => this.organizationId(),
    () => this.auth.canInOrganization(ProviderPermissions.SERVICE_READ),
  );
  private readonly catalog = injectActiveAutoServicesQuery();
  private readonly mutations = injectProviderServiceMutations(() => this.organizationId());

  protected readonly availableServices = computed(() => {
    const offered = new Set((this.offer.data() ?? []).map((service) => service.serviceId));
    return (this.catalog.data() ?? []).filter((service) => !offered.has(service.id));
  });

  protected readonly editing = signal<ProviderService | 'new' | null>(null);
  protected readonly editingId = computed(() => {
    const current = this.editing();
    return current !== null && current !== 'new' ? current.id : null;
  });
  protected readonly confirmRemoveId = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly selection = injectSelection(
    () => this.offer.data(),
    (service: ProviderService) => service.id,
  );
  protected readonly bulk = new BulkRunner();
  protected readonly bulkRemoving = signal(false);
  protected readonly plural = plural;

  protected bulkRemove(): void {
    void this.bulk
      .run(
        this.selection,
        this.selection.items(),
        (service) => this.mutations.remove.mutateAsync(service.id),
        (n) => plural(n, 'service retiré', 'services retirés'),
      )
      .then(() => this.bulkRemoving.set(false));
  }

  protected remove(service: ProviderService): void {
    this.confirmRemoveId.set(null);
    this.actionError.set(null);
    this.mutations.remove.mutate(service.id, {
      onError: (error) => this.actionError.set(problemMessage(error, 'Suppression impossible')),
    });
  }
}
