import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { injectLinkState } from '@core/navigation/link-state';
import { injectActiveAutoServicesQuery } from '@features/catalog/catalog.queries';
import { RequestStatusBadge } from '@features/service-requests/components/request-status-badge';
import { RequestTimeline } from '@features/service-requests/components/request-timeline';
import {
  injectAdminRequestHistoryQuery,
  injectAdminRequestStatsQuery,
  injectAdminRequestsCsvExport,
  injectAdminRequestsQuery,
} from '@features/service-requests/service-requests.queries';
import {
  REQUEST_STATUSES,
  RequestStatus,
  ServiceRequest,
  locationLabels,
  requestStatusLabels,
  vehicleName,
} from '@features/service-requests/service-requests.types';
import { AdminPageHeader } from '@layouts/backoffice/admin-page-header';
import { formatNumber } from '@shared/utils/number';
import {
  ExportButton,
  Button,
  Card,
  Drawer,
  EmptyState,
  Icon,
  MultiSelectChip,
  MultiSelectOption,
  Spinner,
  chipClass,
  chipCountClass,
  Pager,
} from '@shared/ui';

const dateFormat = new Intl.DateTimeFormat('fr-TN', { dateStyle: 'medium' });

/**
 * Every service request on the platform (read only). ?status, ?organizationId and ?userId come
 * from the dashboard, organization and user pages.
 */
@Component({
  selector: 'app-admin-requests-page',
  imports: [
    Pager,
    AdminPageHeader,
    ExportButton,
    Button,
    Card,
    Drawer,
    EmptyState,
    Icon,
    MultiSelectChip,
    RequestStatusBadge,
    RequestTimeline,
    RouterLink,
    Spinner,
  ],
  template: `
    <app-admin-page-header
      title="Demandes"
      subtitle="Toutes les demandes envoyées aux prestataires, avec leur avancement."
      ><app-export-button actions [exporter]="exportCsv"
    /></app-admin-page-header>
    <div class="px-4 py-5 md:px-8 md:py-8">
      <div
        class="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          [attr.aria-selected]="statusFilter() === null"
          [class]="chip(statusFilter() === null)"
          (click)="selectStatus(null)"
        >
          Toutes
          @if (showCounts() && stats.data(); as figures) {
            <span [class]="countClass(statusFilter() === null)">{{ figures.total }}</span>
          }
        </button>
        @for (option of statuses; track option) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="statusFilter() === option"
            [class]="chip(statusFilter() === option)"
            (click)="selectStatus(option)"
          >
            {{ statusLabels[option] }}
            @if (showCounts() && stats.data(); as figures) {
              <span [class]="countClass(statusFilter() === option)">{{
                figures.byStatus[option]
              }}</span>
            }
          </button>
        }
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2">
        <app-multi-select-chip
          label="Services"
          searchPlaceholder="Rechercher un service"
          [options]="serviceOptions()"
          [(value)]="serviceFilter"
        />
        <label
          class="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-body-sm text-foreground-muted transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25 max-sm:flex-1"
        >
          Du
          <input
            type="date"
            class="min-w-0 bg-transparent text-foreground outline-none"
            [value]="from() ?? ''"
            [attr.max]="to()"
            (change)="setDate('from', $any($event.target).value)"
          />
        </label>
        <label
          class="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-body-sm text-foreground-muted transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25 max-sm:flex-1"
        >
          Au
          <input
            type="date"
            class="min-w-0 bg-transparent text-foreground outline-none"
            [value]="to() ?? ''"
            [attr.min]="from()"
            (change)="setDate('to', $any($event.target).value)"
          />
        </label>
        @if (organizationFilter() !== null) {
          <button type="button" [class]="chip(true)" (click)="organizationFilter.set(null)">
            {{ requests.data()?.content?.[0]?.organization?.name ?? 'Une entreprise' }}
            <svg appIcon name="x" class="size-3.5"></svg>
          </button>
        }
        @if (userFilter() !== null) {
          <button type="button" [class]="chip(true)" (click)="userFilter.set(null)">
            {{ requests.data()?.content?.[0]?.customer?.fullName ?? 'Un client' }}
            <svg appIcon name="x" class="size-3.5"></svg>
          </button>
        }
        @if (from() || to()) {
          <button appButton variant="ghost" size="sm" type="button" (click)="clearDates()">
            Effacer les dates
          </button>
        }
      </div>

      <app-card class="mt-4 overflow-hidden p-0">
        @if (requests.isPending()) {
          <div class="p-6"><app-spinner /></div>
        } @else if (requests.data(); as page) {
          @if (page.content.length) {
            <table class="ac-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Client</th>
                  <th>Entreprise</th>
                  <th>Souhaitée le</th>
                  <th>Envoyée le</th>
                  <th>Statut</th>
                  <th class="ac-cell-end"><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                @for (request of page.content; track request.id) {
                  <tr>
                    <td>
                      <p class="text-label text-foreground">
                        {{ request.service.name ?? 'Service retiré' }}
                      </p>
                      <p class="text-caption text-foreground-muted">
                        {{ locationLabels[request.locationType] }}
                      </p>
                    </td>
                    <td>
                      @if (request.customer; as customer) {
                        <a
                          [routerLink]="['/admin/users', customer.id]"
                          class="text-foreground hover:text-primary hover:underline"
                          >{{ customer.fullName }}</a
                        >
                      } @else {
                        —
                      }
                    </td>
                    <td>
                      @if (request.organization; as organization) {
                        <a
                          [routerLink]="['/admin/organizations', organization.id]"
                          class="text-foreground hover:text-primary hover:underline"
                          >{{ organization.name }}</a
                        >
                      } @else {
                        —
                      }
                    </td>
                    <td class="whitespace-nowrap">{{ format(request.desiredDate) }}</td>
                    <td class="whitespace-nowrap max-md:hidden">{{ format(request.createdAt) }}</td>
                    <td><app-request-status-badge [status]="request.status" /></td>
                    <td class="ac-cell-end">
                      <button
                        appButton
                        variant="ghost"
                        size="sm"
                        type="button"
                        (click)="opened.set(request)"
                      >
                        Détails
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <app-empty-state
              image="empty-requests"
              size="sm"
              title="Aucune demande"
              description="Aucune demande ne correspond à ces filtres."
            />
          }
          <app-pager [page]="page.page" (go)="pageIndex.set($event)" />
        }
      </app-card>

      <app-drawer
        [title]="opened()?.service?.name ?? 'Demande'"
        [description]="opened()?.organization?.name ?? null"
        [open]="opened() !== null"
        (closed)="opened.set(null)"
      >
        @if (opened(); as request) {
          <div class="flex flex-col gap-6 text-body-sm">
            <div class="flex flex-wrap items-center gap-2">
              <app-request-status-badge [status]="request.status" />
              <span class="text-caption text-foreground-muted"
                >Souhaitée le {{ format(request.desiredDate) }} ·
                {{ locationLabels[request.locationType] }}</span
              >
            </div>
            <dl class="flex flex-col gap-2">
              @if (request.vehicle; as vehicle) {
                <div>
                  <dt class="text-caption text-foreground-muted">Véhicule</dt>
                  <dd>
                    {{ vehicleName(vehicle) }}
                    @if (vehicle.mileage !== null) {
                      · <span class="text-plate">{{ formatNumber(vehicle.mileage) }} km</span>
                    }
                    @if (vehicle.plate) {
                      · <span class="text-plate">{{ vehicle.plate }}</span>
                    }
                  </dd>
                </div>
              }
              @if (request.location) {
                <div>
                  <dt class="text-caption text-foreground-muted">Adresse</dt>
                  <dd>{{ request.location }}</dd>
                </div>
              }
              @if (request.note) {
                <div>
                  <dt class="text-caption text-foreground-muted">Note du client</dt>
                  <dd>{{ request.note }}</dd>
                </div>
              }
              @if (request.rejectionReason ?? request.cancellationReason; as reason) {
                <div>
                  <dt class="text-caption text-foreground-muted">Motif</dt>
                  <dd>{{ reason }}</dd>
                </div>
              }
              @if (request.customer; as customer) {
                <div>
                  <dt class="text-caption text-foreground-muted">Contact</dt>
                  <dd>{{ customer.email ?? 'Sans compte' }} · {{ customer.phone ?? '—' }}</dd>
                </div>
              }
            </dl>
            <div>
              @if (history.isPending()) {
                <app-spinner />
              } @else if (history.data(); as changes) {
                <app-request-timeline [history]="changes" />
              }
            </div>
          </div>
        }
        @if (opened(); as request) {
          @if (request.customer; as customer) {
            <a
              footer
              appButton
              variant="secondary"
              [routerLink]="['/admin/users', customer.id]"
              (click)="opened.set(null)"
              >Fiche client</a
            >
          }
          @if (request.organization; as organization) {
            <a
              footer
              appButton
              [routerLink]="['/admin/organizations', organization.id]"
              (click)="opened.set(null)"
              >Entreprise</a
            >
          }
        }
      </app-drawer>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRequestsPage {
  /** Query param, bound by withComponentInputBinding(). */
  readonly status = input<string>();
  /** One garage or one client, when coming from their page. */
  private readonly link = injectLinkState();

  protected readonly statuses = REQUEST_STATUSES;
  protected readonly statusLabels = requestStatusLabels;
  protected readonly locationLabels = locationLabels;
  protected readonly vehicleName = vehicleName;
  protected readonly formatNumber = formatNumber;

  protected readonly statusFilter = linkedSignal<RequestStatus | null>(() => {
    const value = this.status();
    return (REQUEST_STATUSES as readonly string[]).includes(value ?? '')
      ? (value as RequestStatus)
      : null;
  });
  protected readonly organizationFilter = linkedSignal(() => this.link().organizationId ?? null);
  protected readonly userFilter = linkedSignal(() => this.link().userId ?? null);
  protected readonly serviceFilter = signal<string[]>([]);
  private readonly services = injectActiveAutoServicesQuery();
  protected readonly serviceOptions = computed<MultiSelectOption<string>[]>(() =>
    (this.services.data() ?? []).map((service) => ({ value: service.id, label: service.name })),
  );
  protected readonly from = signal<string | null>(null);
  protected readonly to = signal<string | null>(null);
  protected readonly pageIndex = linkedSignal(() => {
    // Back to the first page whenever a filter changes.
    this.statusFilter();
    this.serviceFilter();
    this.organizationFilter();
    this.userFilter();
    this.from();
    this.to();
    return 0;
  });
  protected readonly opened = signal<ServiceRequest | null>(null);

  protected readonly requests = injectAdminRequestsQuery(() => ({
    status: this.statusFilter(),
    serviceIds: this.serviceFilter(),
    organizationId: this.organizationFilter(),
    userId: this.userFilter(),
    from: this.from(),
    to: this.to(),
    page: this.pageIndex(),
  }));
  private readonly exportRequests = injectAdminRequestsCsvExport();
  protected readonly exportCsv = () =>
    this.exportRequests({
      status: this.statusFilter(),
      serviceIds: this.serviceFilter(),
      organizationId: this.organizationFilter(),
      userId: this.userFilter(),
      from: this.from(),
      to: this.to(),
      page: 0,
    });
  protected readonly stats = injectAdminRequestStatsQuery(() => true);
  protected readonly history = injectAdminRequestHistoryQuery(() => this.opened()?.id ?? null);

  // Platform-wide figures: hidden once the list is narrowed to one client, garage or period.
  protected readonly showCounts = computed(
    () =>
      this.organizationFilter() === null &&
      this.userFilter() === null &&
      !this.from() &&
      !this.to(),
  );

  protected selectStatus(status: RequestStatus | null): void {
    this.statusFilter.set(status);
  }

  /** A typed date can still cross the other one: the range then shrinks to that day. */
  protected setDate(which: 'from' | 'to', value: string): void {
    (which === 'from' ? this.from : this.to).set(value || null);
    const from = this.from();
    const to = this.to();
    if (from && to && from > to) (which === 'from' ? this.to : this.from).set(value);
  }

  protected clearDates(): void {
    this.from.set(null);
    this.to.set(null);
  }

  protected chip(selected: boolean): string {
    return chipClass(selected);
  }

  protected countClass(selected: boolean): string {
    return chipCountClass(selected);
  }

  protected format(value: string): string {
    return dateFormat.format(new Date(value));
  }
}
