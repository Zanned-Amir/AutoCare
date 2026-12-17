import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';

import { problemMessage } from '@core/api/api';
import {
  injectDeveloperSettingsQuery,
  injectPlatformSettingsMutations,
  injectServiceStatusQuery,
} from '@features/platform/platform.queries';
import { ConfigurationItem, DeveloperSettings } from '@features/platform/platform.types';
import { AdminPageHeader } from '@layouts/backoffice/admin-page-header';
import { Badge, Button, Card, Icon, Spinner, Switch, ToastService, inputClasses } from '@shared/ui';

type FeatureSwitch = Exclude<
  keyof DeveloperSettings,
  'maintenanceMode' | 'maintenanceMessage' | 'updatedAt'
>;

const FEATURES: { key: FeatureSwitch; label: string; hint: string }[] = [
  {
    key: 'signupsEnabled',
    label: 'Inscriptions',
    hint: 'Création de comptes par e-mail sur le site et les applications.',
  },
  {
    key: 'garageSignupsEnabled',
    label: 'Inscriptions des garages',
    hint: 'Nouvelles demandes d’entreprise (site et AutoCare Pro).',
  },
  {
    key: 'bookingsEnabled',
    label: 'Réservations',
    hint: 'Nouvelles demandes de service. Celles en cours continuent.',
  },
  { key: 'reviewsEnabled', label: 'Avis', hint: 'Les clients ne peuvent plus noter un garage.' },
  { key: 'assistantEnabled', label: 'Assistant IA', hint: 'Le chat répond « indisponible ».' },
  {
    key: 'emailsEnabled',
    label: 'E-mails sortants',
    hint: 'Aucun e-mail ne part, codes et liens de connexion compris.',
  },
];

/**
 * "Développeur": maintenance mode, switches that pause parts of the platform, and the
 * state of the services the API depends on. Technical controls, apart from "Paramètres".
 */
@Component({
  selector: 'app-admin-developer-page',
  imports: [AdminPageHeader, Badge, Button, Card, DatePipe, Icon, Spinner, Switch],
  template: `
    <app-admin-page-header
      title="Développeur"
      subtitle="Maintenance, interrupteurs de fonctionnalités et état des services."
    >
      <button
        appButton
        actions
        variant="secondary"
        size="sm"
        type="button"
        [disabled]="services.isFetching()"
        (click)="services.refetch()"
      >
        <svg appIcon name="reset" class="size-4"></svg>
        Vérifier les services
      </button>
    </app-admin-page-header>

    <div class="grid gap-6 px-4 py-5 md:px-8 md:py-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div class="flex min-w-0 flex-col gap-6">
        @if (settings.isPending()) {
          <app-spinner />
        } @else if (settings.isError()) {
          <p class="text-body-sm text-error">Impossible de charger les réglages.</p>
        } @else if (form(); as f) {
          <app-card [class.border-warning]="f.maintenanceMode">
            <div class="flex items-start justify-between gap-4">
              <div>
                <h2 class="text-h4">Mode maintenance</h2>
                <p class="mt-1 text-body-sm text-foreground-muted">
                  Les clients et les garages voient une page de maintenance et l’API leur répond
                  503. Le backoffice reste ouvert.
                </p>
              </div>
              <app-switch
                label="Mode maintenance"
                [checked]="f.maintenanceMode"
                (checkedChange)="patch({ maintenanceMode: $event })"
              />
            </div>
            <label class="mt-4 flex flex-col gap-1.5">
              <span class="text-label">Message affiché (optionnel)</span>
              <textarea
                [class]="inputClasses"
                rows="2"
                maxlength="500"
                placeholder="Nous mettons AutoCare à jour. Retour prévu vers 14h."
                [value]="f.maintenanceMessage ?? ''"
                (input)="patch({ maintenanceMessage: $any($event.target).value })"
              ></textarea>
            </label>
          </app-card>

          <app-card class="p-0">
            <div class="border-b border-border-subtle px-6 py-4">
              <h2 class="text-h4">Fonctionnalités</h2>
              <p class="mt-1 text-body-sm text-foreground-muted">
                Couper une fonction refuse les nouvelles actions avec un message clair, sans rien
                supprimer.
              </p>
            </div>
            <ul class="divide-y divide-border-subtle">
              @for (feature of features; track feature.key) {
                <li class="flex items-center justify-between gap-4 px-6 py-4">
                  <div class="min-w-0">
                    <p class="text-label text-foreground">
                      {{ feature.label }}
                      @if (!f[feature.key]) {
                        <app-badge tone="warning" class="ms-2">Suspendu</app-badge>
                      }
                    </p>
                    <p class="text-caption text-foreground-muted">{{ feature.hint }}</p>
                  </div>
                  <app-switch
                    [label]="feature.label"
                    [checked]="f[feature.key]"
                    (checkedChange)="toggle(feature.key, $event)"
                  />
                </li>
              }
            </ul>
          </app-card>

          @if (error(); as message) {
            <p
              class="rounded-xl border border-error bg-error-subtle px-4 py-3 text-body-sm text-error"
            >
              {{ message }}
            </p>
          }

          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-caption text-foreground-muted">
              @if (settings.data()?.updatedAt; as at) {
                Modifié le {{ at | date: 'dd/MM/yyyy à HH:mm' }}
              }
            </p>
            <div class="flex gap-2">
              <button
                appButton
                variant="ghost"
                type="button"
                [disabled]="!dirty() || mutations.developer.isPending()"
                (click)="reset()"
              >
                Annuler
              </button>
              <button
                appButton
                type="button"
                [variant]="turningMaintenanceOn() ? 'danger' : 'primary'"
                [disabled]="!dirty() || mutations.developer.isPending()"
                (click)="save()"
              >
                {{
                  mutations.developer.isPending()
                    ? 'Enregistrement…'
                    : turningMaintenanceOn()
                      ? 'Activer la maintenance'
                      : 'Enregistrer'
                }}
              </button>
            </div>
          </div>
        }
      </div>

      <div class="flex min-w-0 flex-col gap-6">
        <app-card class="p-0">
          <div
            class="flex items-center justify-between gap-3 border-b border-border-subtle px-6 py-4"
          >
            <h2 class="text-h4">État des services</h2>
            @if (services.data()?.checkedAt; as at) {
              <span class="text-caption text-foreground-muted">{{ at | date: 'HH:mm:ss' }}</span>
            }
          </div>
          @if (services.isPending()) {
            <div class="p-6"><app-spinner /></div>
          } @else if (services.isError()) {
            <p class="p-6 text-body-sm text-error">La vérification a échoué.</p>
          } @else {
            <ul class="divide-y divide-border-subtle">
              @for (s of services.data()?.services ?? []; track s.key) {
                <li class="flex items-start gap-3 px-6 py-3">
                  <span
                    class="mt-1.5 size-2.5 shrink-0 rounded-full"
                    [class.bg-success]="s.status === 'UP'"
                    [class.bg-error]="s.status === 'DOWN'"
                    [class.bg-border-strong]="s.status === 'OFF'"
                  ></span>
                  <div class="min-w-0 flex-1">
                    <p class="text-label text-foreground">{{ s.label }}</p>
                    @if (s.detail) {
                      <p class="break-words text-caption text-foreground-muted">{{ s.detail }}</p>
                    }
                  </div>
                  <span class="shrink-0 text-caption text-foreground-muted">
                    @switch (s.status) {
                      @case ('UP') {
                        {{ s.latencyMs }} ms
                      }
                      @case ('DOWN') {
                        <span class="text-error">Hors service</span>
                      }
                      @default {
                        Désactivé
                      }
                    }
                  </span>
                </li>
              }
            </ul>
          }
        </app-card>

        @if (configuration().length) {
          <app-card class="p-0">
            <div class="border-b border-border-subtle px-6 py-4">
              <h2 class="text-h4">Intégrations</h2>
              <p class="mt-1 text-body-sm text-foreground-muted">
                Réglées dans le fichier .env du serveur. Les clés ne sont jamais affichées ici.
              </p>
            </div>
            @for (group of configuration(); track group.name) {
              <p class="px-6 pt-4 text-overline text-foreground-muted">{{ group.name }}</p>
              <ul class="px-6 pb-2">
                @for (item of group.items; track item.key) {
                  <li class="flex items-start justify-between gap-3 py-2">
                    <div class="min-w-0">
                      <p class="text-body-sm text-foreground">{{ item.label }}</p>
                      <p class="break-words font-mono text-caption text-foreground-muted">
                        {{ item.hint }}
                      </p>
                    </div>
                    <app-badge [tone]="item.configured ? 'success' : 'neutral'">
                      {{ item.configured ? 'Actif' : 'Non configuré' }}
                    </app-badge>
                  </li>
                }
              </ul>
            }
          </app-card>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDeveloperPage {
  private readonly toast = inject(ToastService);
  protected readonly settings = injectDeveloperSettingsQuery();
  protected readonly services = injectServiceStatusQuery();
  protected readonly mutations = injectPlatformSettingsMutations();
  protected readonly features = FEATURES;
  protected readonly inputClasses = inputClasses;

  protected readonly form = signal<DeveloperSettings | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly dirty = computed(() => {
    const saved = this.settings.data();
    const current = this.form();
    return !!saved && !!current && comparable(saved) !== comparable(current);
  });
  protected readonly turningMaintenanceOn = computed(
    () => !!this.form()?.maintenanceMode && !this.settings.data()?.maintenanceMode,
  );

  protected readonly configuration = computed(() => {
    const groups = new Map<string, ConfigurationItem[]>();
    for (const item of this.services.data()?.configuration ?? []) {
      groups.set(item.group, [...(groups.get(item.group) ?? []), item]);
    }
    return [...groups].map(([name, items]) => ({ name, items }));
  });

  constructor() {
    effect(() => {
      const saved = this.settings.data();
      if (saved && !this.form()) this.form.set({ ...saved });
    });
  }

  protected patch(value: Partial<DeveloperSettings>): void {
    this.form.update((f) => (f ? { ...f, ...value } : f));
  }

  protected toggle(key: FeatureSwitch, on: boolean): void {
    this.patch({ [key]: on });
  }

  protected reset(): void {
    const saved = this.settings.data();
    if (saved) this.form.set({ ...saved });
    this.error.set(null);
  }

  protected save(): void {
    const f = this.form();
    if (!f || !this.dirty()) return;
    this.error.set(null);
    const maintenanceChanged = f.maintenanceMode !== this.settings.data()?.maintenanceMode;
    this.mutations.developer.mutate(f, {
      onSuccess: (saved) => {
        this.form.set({ ...saved });
        this.toast.success(
          maintenanceChanged
            ? saved.maintenanceMode
              ? 'Maintenance activée : seuls les comptes du backoffice ont accès.'
              : 'Maintenance terminée : la plateforme est de nouveau ouverte.'
            : 'Réglages enregistrés',
        );
      },
      onError: (e) => this.error.set(problemMessage(e, 'Enregistrement impossible.')),
    });
  }
}

function comparable(settings: DeveloperSettings): string {
  const values = Object.entries(settings)
    .filter(([key]) => key !== 'updatedAt')
    .map(([key, value]) => [key, value === '' ? null : value] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(values);
}
