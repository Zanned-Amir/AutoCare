import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { problemMessage } from '@core/api/api';
import { OrganizationForm } from '@features/organizations/components/organization-form';
import { OrganizationStatusBadge } from '@features/organizations/components/organization-status-badge';
import {
  injectAdminOrganizationsQuery,
  injectOrganizationsCsvExport,
  injectGovernoratesQuery,
  injectModerateOrganizationMutation,
  injectOrganizationDocumentsForReviewQuery,
} from '@features/organizations/organizations.queries';
import {
  Organization,
  OrganizationStatus,
  OrganizationType,
} from '@features/organizations/organizations.types';
import {
  ExportButton,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FilterGroup,
  FilterToolbar,
  FilterValues,
  Modal,
  Spinner,
  chipClass,
  Avatar,
  Pager,
  RowMenu,
  BulkBar,
  BulkNotice,
  BulkRunner,
  CheckAll,
  CheckRow,
  injectSelection,
  plural,
} from '@shared/ui';
import { AdminPageHeader } from '@layouts/backoffice/admin-page-header';

const dateFormat = new Intl.DateTimeFormat('fr-TN', { dateStyle: 'medium' });

const DEFAULT_SORT = 'createdAt,desc';

const FILTERS: { status: OrganizationStatus | null; label: string }[] = [
  { status: 'PENDING', label: 'À valider' },
  { status: 'APPROVED', label: 'Validées' },
  { status: 'SUSPENDED', label: 'Suspendues' },
  { status: null, label: 'Toutes' },
];

@Component({
  selector: 'app-admin-organizations-page',
  imports: [
    BulkBar,
    BulkNotice,
    CheckAll,
    CheckRow,
    RowMenu,
    Pager,
    Avatar,
    AdminPageHeader,
    ExportButton,
    Button,
    Card,
    ConfirmDialog,
    EmptyState,
    FilterToolbar,
    Modal,
    OrganizationForm,
    OrganizationStatusBadge,
    RouterLink,
    Spinner,
  ],
  template: `
    <app-admin-page-header
      title="Entreprises"
      subtitle="Validez les garages et gérez leur statut dans la recherche."
    >
      <app-export-button actions [exporter]="exportCsv" />
      <button appButton actions type="button" (click)="creating.set(true)">
        Nouvelle entreprise
      </button>
    </app-admin-page-header>
    <div class="px-4 py-5 md:px-8 md:py-8">
      <app-modal
        size="xl"
        title="Nouvelle entreprise"
        description="Pour un garage qui s’est inscrit par téléphone ou en agence : il en devient le propriétaire."
        [open]="creating()"
        (closed)="creating.set(false)"
      >
        @if (creating()) {
          <app-organization-form
            mode="admin"
            (saved)="created($event)"
            (cancelled)="creating.set(false)"
          />
        }
      </app-modal>
      <app-confirm-dialog
        [open]="suspendTarget() !== null"
        tone="danger"
        icon="building"
        title="Suspendre cette entreprise ?"
        [description]="
          (suspendTarget()?.name ?? '') +
          ' disparaît de la recherche et ne reçoit plus de demandes. Vous pourrez la valider à nouveau.'
        "
        confirmLabel="Suspendre"
        [busy]="moderate.isPending()"
        [error]="actionError()"
        (confirmed)="confirmSuspend()"
        (cancelled)="suspendTarget.set(null)"
      />
      <app-confirm-dialog
        [open]="bulkSuspending()"
        tone="danger"
        icon="building"
        [title]="'Suspendre ' + plural(toSuspend().length, 'entreprise') + ' ?'"
        description="Elles disparaissent de la recherche et ne reçoivent plus de demandes. Vous pourrez les valider à nouveau."
        confirmLabel="Suspendre"
        [busy]="bulk.busy()"
        (confirmed)="bulkSuspend()"
        (cancelled)="bulkSuspending.set(false)"
      />
      <app-bulk-notice [runner]="bulk" />

      @if (createdName(); as name) {
        <p class="mb-4 rounded-2xl bg-success-subtle px-4 py-3 text-body-sm text-success">
          {{ name }} est créée.
        </p>
      }
      <div
        class="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
        role="tablist"
      >
        @for (filter of filters; track filter.label) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="status() === filter.status"
            [class]="tabClass(filter.status)"
            (click)="selectStatus(filter.status)"
          >
            {{ filter.label }}
          </button>
        }
      </div>

      <app-filter-toolbar
        class="mt-4"
        searchPlaceholder="Nom, ville ou téléphone"
        [search]="q()"
        [groups]="filterGroups()"
        [values]="{ type: type(), governorate: governorate() }"
        [sortOptions]="sortOptions"
        [sort]="sort()"
        [canReset]="narrowed()"
        (searchChange)="q.set($event); pageIndex.set(0)"
        (filtersChange)="applyFilters($event)"
        (sortChange)="sort.set($event); pageIndex.set(0)"
        (resetAll)="resetFilters()"
      />

      @if (actionError(); as message) {
        <p class="mt-4 rounded-control bg-error-subtle px-3 py-2 text-body-sm text-error">
          {{ message }}
        </p>
      }

      <app-card class="mt-4 overflow-hidden p-0">
        @if (organizations.isPending()) {
          <div class="p-6"><app-spinner /></div>
        } @else if (organizations.data(); as page) {
          @if (page.content.length) {
            <table class="ac-table">
              <thead>
                <tr>
                  <th class="ac-cell-check"><input [appCheckAll]="selection" /></th>
                  <th>Entreprise</th>
                  <th>Ville</th>
                  <th>Téléphone</th>
                  <th>Inscrite le</th>
                  <th>Statut</th>
                  <th class="ac-cell-end"><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                @for (organization of page.content; track organization.id) {
                  <tr [class.is-selected]="selection.has(organization)">
                    <td class="ac-cell-check">
                      <input
                        [appCheckRow]="selection"
                        [row]="organization"
                        [label]="organization.name"
                      />
                    </td>
                    <td>
                      <div class="flex items-center gap-3">
                        <app-avatar [name]="organization.name" />
                        <a
                          [routerLink]="['/admin/organizations', organization.id]"
                          class="text-label text-foreground hover:text-primary hover:underline"
                          >{{ organization.name }}</a
                        >
                      </div>
                    </td>
                    <td>{{ organization.city }}, {{ organization.governorate }}</td>
                    <td class="whitespace-nowrap tabular-nums">{{ organization.phone }}</td>
                    <td class="whitespace-nowrap max-md:hidden">
                      {{ format(organization.createdAt) }}
                    </td>
                    <td><app-organization-status-badge [status]="organization.status" /></td>
                    <td class="ac-cell-end">
                      <div class="inline-flex items-center gap-1">
                        <!-- A first approval goes through the checklist of the detail page. -->
                        @if (organization.status === 'PENDING') {
                          <a
                            appButton
                            size="sm"
                            [routerLink]="['/admin/organizations', organization.id]"
                            >Examiner</a
                          >
                        }
                        <app-row-menu [label]="'Actions pour ' + organization.name">
                          <a [routerLink]="['/admin/organizations', organization.id]"
                            >Ouvrir la fiche</a
                          >
                          <button
                            type="button"
                            (click)="
                              documentsFor.set(
                                documentsFor() === organization.id ? null : organization.id
                              )
                            "
                          >
                            {{
                              documentsFor() === organization.id
                                ? 'Masquer les documents'
                                : 'Voir les documents'
                            }}
                          </button>
                          @if (organization.status === 'SUSPENDED') {
                            <button
                              type="button"
                              [disabled]="moderate.isPending()"
                              (click)="approve(organization)"
                            >
                              Réactiver
                            </button>
                          } @else {
                            <button
                              type="button"
                              class="danger"
                              (click)="actionError.set(null); suspendTarget.set(organization)"
                            >
                              Suspendre
                            </button>
                          }
                        </app-row-menu>
                      </div>
                    </td>
                  </tr>
                  @if (documentsFor() === organization.id) {
                    <tr>
                      <td colspan="7" class="ac-cell-wide">
                        @for (document of documents.data() ?? []; track document.id) {
                          <a
                            [href]="document.url"
                            target="_blank"
                            rel="noopener"
                            class="mr-4 text-primary underline"
                            >{{ document.originalName }}</a
                          >
                        } @empty {
                          <span class="text-foreground-muted">Aucun document envoyé.</span>
                        }
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          } @else {
            <app-empty-state
              image="pro-garage"
              size="sm"
              title="Aucune entreprise"
              description="Aucune entreprise ne correspond à ce statut ou à ces filtres."
            />
          }
          <app-pager [page]="page.page" (go)="pageIndex.set($event)" />
        }
      </app-card>
      <app-bulk-bar [count]="selection.count()" (cleared)="selection.clear()">
        @if (toApprove().length) {
          <button
            type="button"
            class="ac-bulk-button"
            [disabled]="bulk.busy()"
            (click)="bulkApprove()"
          >
            Valider ({{ toApprove().length }})
          </button>
        }
        @if (toSuspend().length) {
          <button
            type="button"
            class="ac-bulk-button danger"
            [disabled]="bulk.busy()"
            (click)="bulkSuspending.set(true)"
          >
            Suspendre ({{ toSuspend().length }})
          </button>
        }
      </app-bulk-bar>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminOrganizationsPage {
  protected readonly documentsFor = signal<string | null>(null);
  protected readonly documents = injectOrganizationDocumentsForReviewQuery(() =>
    this.documentsFor(),
  );
  protected readonly filters = FILTERS;
  protected readonly status = signal<OrganizationStatus | null>('PENDING');
  protected readonly pageIndex = signal(0);
  protected readonly suspendTarget = signal<Organization | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly q = signal('');
  protected readonly type = signal<OrganizationType | null>(null);
  protected readonly governorate = signal<string | null>(null);
  protected readonly sort = signal(DEFAULT_SORT);
  protected readonly sortOptions = [
    { value: 'createdAt,desc', label: 'Plus récentes' },
    { value: 'createdAt,asc', label: 'Plus anciennes' },
    { value: 'name,asc', label: 'Nom (A → Z)' },
  ];
  private readonly governorates = injectGovernoratesQuery();
  protected readonly filterGroups = computed<FilterGroup[]>(() => [
    {
      key: 'type',
      label: 'Activité',
      options: [
        { value: 'PROVIDER', label: 'Garages et services' },
        { value: 'SELLER', label: 'Vendeurs de pièces' },
      ],
    },
    {
      key: 'governorate',
      label: 'Gouvernorat',
      searchable: true,
      options: (this.governorates.data() ?? []).map((name) => ({ value: name, label: name })),
    },
  ]);
  protected readonly narrowed = computed(
    () => !!this.q() || !!this.type() || !!this.governorate() || this.sort() !== DEFAULT_SORT,
  );
  protected readonly organizations = injectAdminOrganizationsQuery(() => ({
    status: this.status(),
    page: this.pageIndex(),
    filters: {
      q: this.q(),
      type: this.type(),
      governorate: this.governorate(),
      sort: this.sort(),
    },
  }));
  private readonly exportOrganizations = injectOrganizationsCsvExport();
  protected readonly exportCsv = () =>
    this.exportOrganizations(this.status(), {
      q: this.q(),
      type: this.type(),
      governorate: this.governorate(),
      sort: this.sort(),
    });
  protected readonly moderate = injectModerateOrganizationMutation();
  protected readonly selection = injectSelection(
    () => this.organizations.data()?.content,
    (organization: Organization) => organization.id,
  );
  /** Pending ones are validated, suspended ones reactivated: the same call. */
  protected readonly toApprove = computed(() =>
    this.selection.items().filter((o) => o.status !== 'APPROVED'),
  );
  protected readonly toSuspend = computed(() =>
    this.selection.items().filter((o) => o.status !== 'SUSPENDED'),
  );
  protected readonly bulkSuspending = signal(false);
  protected readonly bulk = new BulkRunner();
  protected readonly plural = plural;

  protected bulkApprove(): void {
    void this.bulk.run(
      this.selection,
      this.toApprove(),
      (o) => this.moderate.mutateAsync({ id: o.id, action: 'approve' }),
      (n) => plural(n, 'entreprise validée', 'entreprises validées'),
    );
  }

  protected bulkSuspend(): void {
    void this.bulk
      .run(
        this.selection,
        this.toSuspend(),
        (o) => this.moderate.mutateAsync({ id: o.id, action: 'suspend' }),
        (n) => plural(n, 'entreprise suspendue', 'entreprises suspendues'),
      )
      .then(() => this.bulkSuspending.set(false));
  }
  /** ?new=1 (dashboard shortcut) opens the create form. */
  readonly new = input<string>();
  protected readonly creating = linkedSignal(() => this.new() === '1');
  protected readonly createdName = signal<string | null>(null);
  private readonly router = inject(Router);

  /** Straight to the new organization's page, where its logo, photos and papers are added. */
  protected created(organization: Organization): void {
    this.creating.set(false);
    this.createdName.set(organization.name);
    void this.router.navigate(['/admin/organizations', organization.id]);
  }

  protected applyFilters(values: FilterValues): void {
    this.type.set((values['type'] as OrganizationType | null) ?? null);
    this.governorate.set(values['governorate'] ?? null);
    this.pageIndex.set(0);
  }

  protected resetFilters(): void {
    this.q.set('');
    this.type.set(null);
    this.governorate.set(null);
    this.sort.set(DEFAULT_SORT);
    this.pageIndex.set(0);
  }

  protected selectStatus(status: OrganizationStatus | null): void {
    this.status.set(status);
    this.pageIndex.set(0);
  }

  protected format(value: string): string {
    return dateFormat.format(new Date(value));
  }

  protected tabClass(status: OrganizationStatus | null): string {
    return chipClass(this.status() === status);
  }

  protected approve(organization: Organization): void {
    this.run(organization.id, 'approve');
  }

  protected confirmSuspend(): void {
    const organization = this.suspendTarget();
    if (!organization) return;
    this.actionError.set(null);
    this.moderate.mutate(
      { id: organization.id, action: 'suspend' },
      {
        onSuccess: () => this.suspendTarget.set(null),
        onError: (error) => this.actionError.set(problemMessage(error, 'Action impossible')),
      },
    );
  }

  private run(id: string, action: 'approve' | 'suspend'): void {
    this.actionError.set(null);
    this.moderate.mutate(
      { id, action },
      { onError: (error) => this.actionError.set(problemMessage(error, 'Action impossible')) },
    );
  }
}
