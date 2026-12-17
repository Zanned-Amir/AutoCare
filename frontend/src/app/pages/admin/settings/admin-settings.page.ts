import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';

import { AuthStore } from '@core/auth/auth.store';
import { problemMessage } from '@core/api/api';
import {
  injectGeneralSettingsQuery,
  injectPlatformSettingsMutations,
} from '@features/platform/platform.queries';
import { GeneralSettings, SettingsPermissions } from '@features/platform/platform.types';
import { AdminPageHeader } from '@layouts/backoffice/admin-page-header';
import {
  Button,
  Card,
  Select,
  SelectOption,
  Spinner,
  ToastService,
  inputClasses,
} from '@shared/ui';

type TextField = Exclude<keyof GeneralSettings, 'defaultLocale' | 'updatedAt'>;

interface ContactField {
  key: TextField;
  label: string;
  type: string;
  max: number;
  placeholder: string;
  wide?: boolean;
}

/** "Paramètres": the platform details shown to visitors, in e-mails and in the apps. */
@Component({
  selector: 'app-admin-settings-page',
  imports: [AdminPageHeader, Button, Card, Select, SelectOption, Spinner],
  template: `
    <app-admin-page-header
      title="Paramètres"
      subtitle="Nom, coordonnées et langue de la plateforme, visibles par les clients et les garages."
    />
    <div class="px-4 py-5 md:px-8 md:py-8">
      @if (settings.isPending()) {
        <app-spinner />
      } @else if (settings.isError()) {
        <p class="text-body-sm text-error">Impossible de charger les paramètres.</p>
      } @else if (form(); as f) {
        <form class="flex max-w-3xl flex-col gap-6" (submit)="$event.preventDefault(); save()">
          <app-card>
            <h2 class="mb-1 text-h4">Identité</h2>
            <p class="mb-4 text-body-sm text-foreground-muted">
              Affichée dans l’en-tête des e-mails et sur la page d’accueil.
            </p>
            <div class="grid gap-4 sm:grid-cols-2">
              <label class="flex flex-col gap-1.5">
                <span class="text-label">Nom de la plateforme</span>
                <input
                  [class]="inputClasses"
                  maxlength="80"
                  [disabled]="!canManage()"
                  [value]="f.platformName"
                  [attr.aria-invalid]="!f.platformName.trim() || null"
                  (input)="set('platformName', $any($event.target).value)"
                />
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-label">Langue par défaut</span>
                <app-select
                  [value]="f.defaultLocale"
                  [disabled]="!canManage()"
                  (valueChange)="patch({ defaultLocale: $any($event) })"
                >
                  <app-option value="fr">Français</app-option>
                  <app-option value="ar">العربية</app-option>
                  <app-option value="en">English</app-option>
                </app-select>
              </label>
              <label class="flex flex-col gap-1.5 sm:col-span-2">
                <span class="text-label">Slogan</span>
                <input
                  [class]="inputClasses"
                  maxlength="160"
                  [disabled]="!canManage()"
                  [value]="f.tagline ?? ''"
                  (input)="set('tagline', $any($event.target).value)"
                />
              </label>
            </div>
          </app-card>

          <app-card>
            <h2 class="mb-1 text-h4">Contact et support</h2>
            <p class="mb-4 text-body-sm text-foreground-muted">
              Donnés aux clients sur la page d’aide et dans les e-mails.
            </p>
            <div class="grid gap-4 sm:grid-cols-2">
              @for (field of contactFields; track field.key) {
                <label class="flex flex-col gap-1.5" [class.sm:col-span-2]="field.wide">
                  <span class="text-label">{{ field.label }}</span>
                  <input
                    [class]="inputClasses"
                    [type]="field.type"
                    [attr.maxlength]="field.max"
                    [placeholder]="field.placeholder"
                    [disabled]="!canManage()"
                    [value]="f[field.key] ?? ''"
                    (input)="set(field.key, $any($event.target).value)"
                  />
                </label>
              }
            </div>
          </app-card>

          @if (error(); as message) {
            <p
              class="rounded-xl border border-error bg-error-subtle px-4 py-3 text-body-sm text-error"
            >
              {{ message }}
            </p>
          }

          @if (canManage()) {
            <div class="flex items-center justify-end gap-2">
              <button
                appButton
                variant="ghost"
                type="button"
                [disabled]="!dirty() || mutations.general.isPending()"
                (click)="reset()"
              >
                Annuler
              </button>
              <button
                appButton
                type="submit"
                [disabled]="!dirty() || !valid() || mutations.general.isPending()"
              >
                {{ mutations.general.isPending() ? 'Enregistrement…' : 'Enregistrer' }}
              </button>
            </div>
          } @else {
            <p class="text-body-sm text-foreground-muted">
              Lecture seule : la permission « settings:manage » est nécessaire pour modifier.
            </p>
          }
        </form>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSettingsPage {
  private readonly auth = inject(AuthStore);
  private readonly toast = inject(ToastService);
  protected readonly settings = injectGeneralSettingsQuery();
  protected readonly mutations = injectPlatformSettingsMutations();
  protected readonly inputClasses = inputClasses;

  protected readonly contactFields: ContactField[] = [
    {
      key: 'contactEmail',
      label: 'E-mail de contact',
      type: 'email',
      max: 160,
      placeholder: 'support@autocare.tn',
    },
    {
      key: 'contactPhone',
      label: 'Téléphone',
      type: 'tel',
      max: 32,
      placeholder: '+216 70 000 000',
    },
    {
      key: 'whatsappPhone',
      label: 'WhatsApp',
      type: 'tel',
      max: 32,
      placeholder: '+216 20 000 000',
    },
    {
      key: 'supportHours',
      label: 'Horaires du support',
      type: 'text',
      max: 160,
      placeholder: 'Lun–Ven 08:00–18:00',
    },
    {
      key: 'address',
      label: 'Adresse',
      type: 'text',
      max: 255,
      placeholder: 'Les Berges du Lac, Tunis',
      wide: true,
    },
    {
      key: 'facebookUrl',
      label: 'Page Facebook',
      type: 'url',
      max: 255,
      placeholder: 'https://facebook.com/…',
    },
    {
      key: 'instagramUrl',
      label: 'Instagram',
      type: 'url',
      max: 255,
      placeholder: 'https://instagram.com/…',
    },
  ];

  protected readonly canManage = computed(() => this.auth.can(SettingsPermissions.SETTINGS_MANAGE));
  protected readonly form = signal<GeneralSettings | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly dirty = computed(() => {
    const saved = this.settings.data();
    const current = this.form();
    return !!saved && !!current && comparable(saved) !== comparable(current);
  });
  protected readonly valid = computed(() => {
    const f = this.form();
    const url = (v: string | null) => !v || v.startsWith('https://');
    return !!f && !!f.platformName.trim() && url(f.facebookUrl) && url(f.instagramUrl);
  });

  constructor() {
    // First load: copy the saved values into the form.
    effect(() => {
      const saved = this.settings.data();
      if (saved && !this.form()) this.form.set({ ...saved });
    });
  }

  protected set(key: TextField, value: string): void {
    this.patch({ [key]: value } as Partial<GeneralSettings>);
  }

  protected patch(value: Partial<GeneralSettings>): void {
    this.form.update((f) => (f ? { ...f, ...value } : f));
  }

  protected reset(): void {
    const saved = this.settings.data();
    if (saved) this.form.set({ ...saved });
    this.error.set(null);
  }

  protected save(): void {
    const f = this.form();
    if (!f || !this.dirty() || !this.valid()) return;
    this.error.set(null);
    this.mutations.general.mutate(f, {
      onSuccess: (saved) => {
        this.form.set({ ...saved });
        this.toast.success('Paramètres enregistrés');
      },
      onError: (e) => this.error.set(problemMessage(e, 'Enregistrement impossible.')),
    });
  }
}

/** Empty and missing fields count as the same value for the dirty check. */
function comparable(settings: GeneralSettings): string {
  const values = Object.entries(settings)
    .filter(([key]) => key !== 'updatedAt')
    .map(([key, value]) => [key, value === '' ? null : value] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(values);
}
