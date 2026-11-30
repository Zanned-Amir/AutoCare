import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

import { Icon } from '@shared/ui';
import { ASSISTANT_PROFILE } from '../assistant.profile';

/** Samir's round photo, or the bot icon when the image cannot load. */
@Component({
  selector: 'app-assistant-avatar',
  imports: [Icon],
  template: `
    @if (!broken()) {
      <img
        [src]="profile.avatar"
        [alt]="decorative() ? '' : profile.name"
        [style.width.px]="size()"
        [style.height.px]="size()"
        class="rounded-full border-2 border-surface bg-primary-subtle object-cover object-top shadow-card"
        decoding="async"
        (error)="broken.set(true)"
      />
    } @else {
      <span
        class="grid place-items-center rounded-full bg-primary-subtle text-primary"
        [style.width.px]="size()"
        [style.height.px]="size()"
        aria-hidden="true"
        ><svg appIcon name="bot" class="size-1/2"></svg
      ></span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block shrink-0 leading-none' },
})
export class AssistantAvatar {
  /** Pixel size of the circle. */
  readonly size = input(32);
  /** True when the name is written next to it. */
  readonly decorative = input(true);

  protected readonly profile = ASSISTANT_PROFILE;
  protected readonly broken = signal(false);
}
