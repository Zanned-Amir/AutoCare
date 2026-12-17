import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

import { problemMessage } from '@core/api/api';
import {
  injectApiCapabilitiesQuery,
  injectApiKeyMutations,
  injectApiKeyUsageQuery,
  injectApiKeysQuery,
} from '@features/api-keys/api-keys.queries';
import { ApiKey } from '@features/api-keys/api-keys.types';
import { formatDateTime } from '@features/helpdesk/helpdesk.format';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Spinner,
  inputClasses,
  Select,
  SelectOption,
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

/** Partner API keys: the full key is shown once, at creation or rotation. */
@Component({
  selector: 'app-admin-api-keys-page',
  imports: [
    BulkBar,
    BulkNotice,
    CheckAll,
    CheckRow,
    RowMenu,
    Select,
    SelectOption,
    AdminPageHeader,
    Badge,
    Button,
    Card,
    ConfirmDialog,
    EmptyState,
    Spinner,
  ],
  template: `
    <app-admin-page-header
      title="Clés API"
      subtitle="Accès partenaires à /api/external/v1 avec l’en-tête X-Api-Key."
    >
      @if (!creating()) {
        <button appButton actions type="button" (click)="creating.set(true)">Nouvelle clé</button>
      }
    </app-admin-page-header>
    <div class="flex flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
      @if (secret(); as key) {
        <app-card class="border-signal-500">
          <h2 class="text-h4">Copiez cette clé maintenant</h2>
          <p class="text-body-sm text-foreground-secondary">Elle ne sera plus jamais affichée.</p>
          <p class="mt-3 select-all break-all rounded-control bg-surface-muted p-3 text-plate">
            {{ key }}
          </p>
          <div class="mt-3 flex gap-2">
            <button appButton size="sm" type="button" (click)="copy(key)">
              {{ copied() ? 'Copiée' : 'Copier' }}
            </button>
            <button appButton variant="ghost" size="sm" type="button" (click)="secret.set(null)">
              J'ai copié la clé
            </button>
          </div>
        </app-card>
      }

      @if (creating()) {
        <app-card class="max-w-2xl">
          <h2 class="mb-4 text-h4">Nouvelle clé</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="flex flex-col gap-1.5 sm:col-span-2"
              ><span class="text-label">Nom du partenaire</span>
              <input
                [class]="inputClasses"
                [value]="label()"
                (input)="label.set($any($event.target).value)"
                placeholder="Assurances Star"
            /></label>
            <label class="flex flex-col gap-1.5"
              ><span class="text-label">Environnement</span>
              <app-select [value]="environment()" (valueChange)="environment.set($event)">
                <app-option value="LIVE">Production</app-option>
                <app-option value="TEST">Test</app-option>
              </app-select></label
            >
            <label class="flex flex-col gap-1.5"
              ><span class="text-label">Requêtes par minute</span>
              <input
                type="number"
                min="1"
                [class]="inputClasses"
                [value]="rate()"
                (input)="rate.set(+$any($event.target).value)"
            /></label>
            <fieldset class="flex flex-col gap-2 sm:col-span-2">
              <legend class="mb-1 text-label">Permissions</legend>
              @for (c of capabilities.data() ?? []; track c.permission) {
                <label class="flex items-start gap-2 text-body-sm">
                  <input
                    type="checkbox"
                    class="mt-0.5 size-4 accent-primary"
                    [checked]="permissions().includes(c.permission)"
                    (change)="toggle(c.permission)"
                  />
                  <span
                    ><span class="text-plate">{{ c.permission }}</span> — {{ c.description }}</span
                  >
                </label>
              }
            </fieldset>
            <label class="flex flex-col gap-1.5 sm:col-span-2"
              ><span class="text-label">IP autorisées (optionnel, séparées par des virgules)</span>
              <input
                [class]="inputClasses"
                [value]="ips()"
                (input)="ips.set($any($event.target).value)"
                placeholder="41.226.0.0/16, 197.0.0.10"
            /></label>
          </div>
          @if (error(); as message) {
            <p class="mt-3 text-body-sm text-error">{{ message }}</p>
          }
          <div class="mt-4 flex justify-end gap-2">
            <button appButton variant="ghost" type="button" (click)="creating.set(false)">
              Annuler
            </button>
            <button appButton type="button" [disabled]="!canCreate()" (click)="create()">
              Créer la clé
            </button>
          </div>
        </app-card>
      }

      @if (actionError(); as message) {
        <p
          class="rounded-2xl border border-error bg-error-subtle px-4 py-3 text-body-sm text-error"
        >
          {{ message }}
        </p>
      }
      <app-bulk-notice [runner]="bulk" />

      <app-card class="overflow-hidden p-0">
        @if (apiKeys.isPending()) {
          <div class="p-6"><app-spinner /></div>
        } @else if (apiKeys.data()?.content?.length) {
          <table class="ac-table">
            <thead>
              <tr>
                <th class="ac-cell-check"><input [appCheckAll]="selection" /></th>
                <th>Partenaire</th>
                <th>Permissions</th>
                <th>Limite</th>
                <th>Dernier appel</th>
                <th>Statut</th>
                <th class="ac-cell-end"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (k of apiKeys.data()?.content ?? []; track k.id) {
                <tr [class.is-selected]="selection.has(k)">
                  <td class="ac-cell-check">
                    <input [appCheckRow]="selection" [row]="k" [label]="k.label" />
                  </td>
                  <td>
                    <p class="text-label text-foreground">{{ k.label }}</p>
                    <p class="text-plate text-caption text-foreground-muted">
                      {{ k.displayPrefix }}
                    </p>
                  </td>
                  <td>
                    <span class="text-caption break-words">{{ k.permissions.join(', ') }}</span>
                  </td>
                  <td class="whitespace-nowrap tabular-nums">{{ k.rateLimitPerMinute }}/min</td>
                  <td class="whitespace-nowrap">{{ format(k.lastUsedAt) }}</td>
                  <td>
                    <app-badge
                      [tone]="
                        k.status === 'ACTIVE'
                          ? 'success'
                          : k.status === 'DISABLED'
                            ? 'warning'
                            : 'neutral'
                      "
                      >{{ statusLabel(k) }}</app-badge
                    >
                  </td>
                  <td class="ac-cell-end">
                    <app-row-menu [label]="'Actions pour ' + k.label">
                      <button
                        type="button"
                        (click)="usageFor.set(usageFor() === k.id ? null : k.id)"
                      >
                        {{ usageFor() === k.id ? 'Masquer l’usage' : 'Voir l’usage' }}
                      </button>
                      @if (k.status !== 'REVOKED') {
                        <button type="button" (click)="toggleStatus(k)">
                          {{ k.status === 'ACTIVE' ? 'Désactiver' : 'Activer' }}
                        </button>
                        <button type="button" (click)="rotate(k)">Régénérer</button>
                        <button type="button" class="danger" (click)="revoke(k)">Révoquer</button>
                      }
                    </app-row-menu>
                  </td>
                </tr>
                @if (usageFor() === k.id) {
                  <tr>
                    <td colspan="7" class="ac-cell-wide text-caption">
                      @for (u of usage.data() ?? []; track u.day) {
                        <p>{{ u.day }} : {{ u.requests }} requêtes, {{ u.rejected }} refusées</p>
                      } @empty {
                        <p>Aucun appel sur 30 jours.</p>
                      }
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        } @else {
          <app-empty-state
            image="empty-search"
            size="sm"
            title="Aucune clé API"
            description="Créez une clé pour donner accès à un partenaire."
          />
        }
      </app-card>
      <app-bulk-bar [count]="selection.count()" (cleared)="selection.clear()">
        @if (toEnable().length) {
          <button
            type="button"
            class="ac-bulk-button"
            [disabled]="bulk.busy()"
            (click)="bulkStatus('ACTIVE')"
          >
            Activer ({{ toEnable().length }})
          </button>
        }
        @if (toDisable().length) {
          <button
            type="button"
            class="ac-bulk-button"
            [disabled]="bulk.busy()"
            (click)="bulkStatus('DISABLED')"
          >
            Désactiver ({{ toDisable().length }})
          </button>
        }
        <button
          type="button"
          class="ac-bulk-button danger"
          [disabled]="bulk.busy()"
          (click)="startBulkRevoke()"
        >
          Révoquer ({{ selection.count() }})
        </button>
      </app-bulk-bar>
    </div>

    <app-confirm-dialog
      [open]="rotating() !== null"
      icon="reset"
      [title]="'Régénérer la clé de ' + (rotating()?.label ?? '') + ' ?'"
      description="Une nouvelle clé est affichée une seule fois. L’ancienne reste valable 24 h."
      confirmLabel="Régénérer"
      [busy]="mutations.rotate.isPending()"
      [error]="dialogError()"
      (confirmed)="confirmRotate()"
      (cancelled)="rotating.set(null)"
    />

    <app-confirm-dialog
      [open]="revoking() !== null || bulkRevoking()"
      tone="danger"
      icon="lock"
      [title]="
        bulkRevoking()
          ? 'Révoquer ' + plural(selection.count(), 'clé') + ' ?'
          : 'Révoquer la clé de ' + (revoking()?.label ?? '') + ' ?'
      "
      [description]="
        bulkRevoking()
          ? 'Ces partenaires perdent l’accès tout de suite. Une clé révoquée ne peut pas être réactivée.'
          : 'Le partenaire perd l’accès tout de suite. Une clé révoquée ne peut pas être réactivée.'
      "
      confirmLabel="Révoquer"
      [busy]="mutations.revoke.isPending() || bulk.busy()"
      [confirmDisabled]="!revokeReason().trim()"
      [error]="dialogError()"
      (confirmed)="confirmRevoke()"
      (cancelled)="revoking.set(null); bulkRevoking.set(false)"
    >
      <label class="mt-4 flex flex-col gap-1.5 text-left">
        <span class="text-label text-foreground">Raison</span>
        <input
          [class]="inputClasses"
          [value]="revokeReason()"
          (input)="revokeReason.set($any($event.target).value)"
          placeholder="Contrat terminé, clé exposée…"
        />
      </label>
    </app-confirm-dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminApiKeysPage {
  protected readonly inputClasses = inputClasses;
  protected readonly format = formatDateTime;
  protected readonly apiKeys = injectApiKeysQuery();
  protected readonly capabilities = injectApiCapabilitiesQuery();
  protected readonly mutations = injectApiKeyMutations();
  protected readonly usageFor = signal<string | null>(null);
  protected readonly usage = injectApiKeyUsageQuery(() => this.usageFor());

  protected readonly creating = signal(false);
  protected readonly label = signal('');
  protected readonly environment = signal<'LIVE' | 'TEST'>('LIVE');
  protected readonly rate = signal(60);
  protected readonly permissions = signal<string[]>(['status:read']);
  protected readonly ips = signal('');
  protected readonly secret = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly dialogError = signal<string | null>(null);
  protected readonly rotating = signal<ApiKey | null>(null);
  protected readonly revoking = signal<ApiKey | null>(null);
  protected readonly revokeReason = signal('');
  /** Revoked keys are final: they cannot be ticked. */
  protected readonly selection = injectSelection(
    () => this.apiKeys.data()?.content,
    (k: ApiKey) => k.id,
    (k) => k.status !== 'REVOKED',
  );
  protected readonly toEnable = computed(() =>
    this.selection.items().filter((k) => k.status === 'DISABLED'),
  );
  protected readonly toDisable = computed(() =>
    this.selection.items().filter((k) => k.status === 'ACTIVE'),
  );
  protected readonly bulk = new BulkRunner();
  protected readonly bulkRevoking = signal(false);
  protected readonly plural = plural;

  protected bulkStatus(status: 'ACTIVE' | 'DISABLED'): void {
    void this.bulk.run(
      this.selection,
      status === 'ACTIVE' ? this.toEnable() : this.toDisable(),
      (k) => this.mutations.setStatus.mutateAsync({ id: k.id, status }),
      (n) =>
        status === 'ACTIVE'
          ? plural(n, 'clé activée', 'clés activées')
          : plural(n, 'clé désactivée', 'clés désactivées'),
    );
  }

  protected startBulkRevoke(): void {
    this.dialogError.set(null);
    this.revokeReason.set('');
    this.bulkRevoking.set(true);
  }
  protected readonly canCreate = computed(
    () =>
      this.label().trim().length > 0 &&
      this.permissions().length > 0 &&
      this.rate() > 0 &&
      !this.mutations.create.isPending(),
  );

  protected toggle(permission: string): void {
    this.permissions.update((list) =>
      list.includes(permission) ? list.filter((p) => p !== permission) : [...list, permission],
    );
  }

  protected create(): void {
    this.error.set(null);
    this.mutations.create.mutate(
      {
        label: this.label(),
        environment: this.environment(),
        permissions: this.permissions(),
        allowedIps: this.ips()
          .split(',')
          .map((ip) => ip.trim())
          .filter(Boolean),
        rateLimitPerMinute: this.rate(),
      },
      {
        onSuccess: ({ key }) => {
          this.showSecret(key);
          this.creating.set(false);
          this.label.set('');
        },
        onError: (e) => this.error.set(problemMessage(e, 'Création impossible')),
      },
    );
  }

  protected rotate(k: ApiKey): void {
    this.dialogError.set(null);
    this.rotating.set(k);
  }

  protected confirmRotate(): void {
    const k = this.rotating();
    if (!k) return;
    this.mutations.rotate.mutate(k.id, {
      onSuccess: ({ key }) => {
        this.rotating.set(null);
        this.showSecret(key);
      },
      onError: (e) => this.dialogError.set(problemMessage(e, 'Régénération impossible')),
    });
  }

  protected revoke(k: ApiKey): void {
    this.dialogError.set(null);
    this.revokeReason.set('');
    this.revoking.set(k);
  }

  protected confirmRevoke(): void {
    if (this.bulkRevoking()) {
      const reason = this.revokeReason().trim();
      void this.bulk
        .run(
          this.selection,
          this.selection.items(),
          (k) => this.mutations.revoke.mutateAsync({ id: k.id, reason }),
          (n) => plural(n, 'clé révoquée', 'clés révoquées'),
        )
        .then(() => this.bulkRevoking.set(false));
      return;
    }
    const k = this.revoking();
    if (!k) return;
    this.mutations.revoke.mutate(
      { id: k.id, reason: this.revokeReason().trim() },
      {
        onSuccess: () => this.revoking.set(null),
        onError: (e) => this.dialogError.set(problemMessage(e, 'Révocation impossible')),
      },
    );
  }

  protected toggleStatus(k: ApiKey): void {
    this.actionError.set(null);
    this.mutations.setStatus.mutate(
      { id: k.id, status: k.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' },
      { onError: (e) => this.actionError.set(problemMessage(e, 'Action impossible')) },
    );
  }

  protected statusLabel(k: ApiKey): string {
    return k.status === 'ACTIVE' ? 'Active' : k.status === 'DISABLED' ? 'Désactivée' : 'Révoquée';
  }

  protected copy(key: string): void {
    void navigator.clipboard?.writeText(key).then(() => this.copied.set(true));
  }

  private showSecret(key: string): void {
    this.copied.set(false);
    this.secret.set(key);
  }
}
