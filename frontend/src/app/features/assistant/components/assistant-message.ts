import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { Icon } from '@shared/ui';
import { parseAssistantMarkdown } from '../assistant.markdown';
import { ASSISTANT_PROFILE } from '../assistant.profile';
import { AssistantAvatar } from './assistant-avatar';
import { AssistantMessage } from '../assistant.types';

/**
 * One message of the assistant chat. The user's text stays plain; the assistant's answer is
 * read as Markdown (headings, lists, tables, warnings) and drawn with design tokens.
 */
@Component({
  selector: 'app-assistant-message',
  imports: [AssistantAvatar, Icon, NgTemplateOutlet],
  template: `
    <ng-template #inlines let-parts>
      @for (part of $any(parts); track $index) {
        @switch (part.kind) {
          @case ('strong') {
            <strong class="font-semibold text-foreground">{{ part.text }}</strong>
          }
          @case ('em') {
            <em>{{ part.text }}</em>
          }
          @case ('code') {
            <code class="rounded bg-surface-muted px-1 py-0.5 font-mono text-[0.9em]">{{
              part.text
            }}</code>
          }
          @default {
            {{ part.text }}
          }
        }
      }
    </ng-template>

    @if (message().role === 'user') {
      <div class="flex justify-end">
        <p
          class="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-body-sm break-words whitespace-pre-line text-primary-foreground"
        >
          {{ message().content }}
        </p>
      </div>
    } @else {
      <div class="flex items-start gap-2.5">
        <app-assistant-avatar class="mt-0.5" [size]="32" />
        <div class="flex min-w-0 flex-1 flex-col gap-1.5">
          <span class="text-caption font-semibold text-foreground-secondary">{{
            profile.name
          }}</span>
          <div
            class="w-fit max-w-full rounded-2xl rounded-tl-md border border-border-subtle bg-surface px-4 py-3 text-body-sm text-foreground-secondary shadow-card"
          >
            @if (!message().content && !message().failed) {
              <span class="flex items-center gap-1 py-1" aria-label="L’assistant écrit">
                @for (dot of [0, 1, 2]; track dot) {
                  <span
                    class="size-2 rounded-full bg-primary/60 motion-safe:animate-bounce"
                    [style.animation-delay.ms]="dot * 150"
                  ></span>
                }
              </span>
            }
            <div class="flex flex-col gap-2.5">
              @for (block of blocks(); track $index) {
                @switch (block.kind) {
                  @case ('heading') {
                    <p
                      [class]="
                        block.level === 2
                          ? 'mt-1 text-label text-primary first:mt-0'
                          : 'text-label text-foreground'
                      "
                    >
                      <ng-container
                        [ngTemplateOutlet]="inlines"
                        [ngTemplateOutletContext]="{ $implicit: block.inlines }"
                      />
                    </p>
                  }
                  @case ('paragraph') {
                    <p class="break-words">
                      <ng-container
                        [ngTemplateOutlet]="inlines"
                        [ngTemplateOutletContext]="{ $implicit: block.inlines }"
                      />
                    </p>
                  }
                  @case ('list') {
                    @if (block.ordered) {
                      <ol class="flex flex-col gap-1.5">
                        @for (item of block.items; track $index; let i = $index) {
                          <li class="flex gap-2.5">
                            <span
                              class="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-primary-subtle text-[11px] font-semibold text-primary"
                              >{{ block.start + i }}</span
                            >
                            <span class="min-w-0 break-words">
                              <ng-container
                                [ngTemplateOutlet]="inlines"
                                [ngTemplateOutletContext]="{ $implicit: item }"
                              />
                            </span>
                          </li>
                        }
                      </ol>
                    } @else {
                      <ul class="flex flex-col gap-1.5">
                        @for (item of block.items; track $index) {
                          <li class="flex gap-2.5">
                            <span
                              class="mt-[0.55em] size-1.5 shrink-0 rounded-full bg-primary"
                              aria-hidden="true"
                            ></span>
                            <span class="min-w-0 break-words">
                              <ng-container
                                [ngTemplateOutlet]="inlines"
                                [ngTemplateOutletContext]="{ $implicit: item }"
                              />
                            </span>
                          </li>
                        }
                      </ul>
                    }
                  }
                  @case ('callout') {
                    <div
                      class="flex gap-2.5 rounded-xl border border-warning/30 bg-warning-subtle px-3 py-2.5 text-foreground"
                      role="note"
                    >
                      <svg
                        appIcon
                        name="triangle-alert"
                        class="mt-0.5 size-4 shrink-0 text-warning"
                      ></svg>
                      <p class="min-w-0 break-words">
                        <ng-container
                          [ngTemplateOutlet]="inlines"
                          [ngTemplateOutletContext]="{ $implicit: block.inlines }"
                        />
                      </p>
                    </div>
                  }
                  @case ('table') {
                    <div class="-mx-1 overflow-x-auto px-1">
                      <table
                        class="w-full min-w-[260px] overflow-hidden rounded-xl border border-border-subtle text-caption"
                      >
                        <thead class="bg-background-subtle text-left text-foreground">
                          <tr>
                            @for (cell of block.head; track $index) {
                              <th class="px-3 py-2 font-semibold">
                                <ng-container
                                  [ngTemplateOutlet]="inlines"
                                  [ngTemplateOutletContext]="{ $implicit: cell }"
                                />
                              </th>
                            }
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-border-subtle">
                          @for (row of block.rows; track $index) {
                            <tr>
                              @for (cell of row; track $index) {
                                <td class="px-3 py-2 align-top">
                                  <ng-container
                                    [ngTemplateOutlet]="inlines"
                                    [ngTemplateOutletContext]="{ $implicit: cell }"
                                  />
                                </td>
                              }
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                  @case ('code') {
                    <pre
                      class="overflow-x-auto rounded-xl bg-surface-muted px-3 py-2 font-mono text-caption text-foreground"
                      >{{ block.text }}</pre>
                  }
                  @case ('rule') {
                    <hr class="border-border-subtle" />
                  }
                }
              }
            </div>
            @if (message().failed) {
              <p class="mt-2 flex items-center gap-1.5 text-error">
                <svg appIcon name="triangle-alert" class="size-4"></svg>
                L’assistant ne répond pas. Réessayez.
              </p>
            }
          </div>
          @if (done()) {
            <button
              type="button"
              class="flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-caption text-foreground-muted hover:bg-surface-muted hover:text-foreground"
              (click)="copy()"
            >
              <svg appIcon [name]="copied() ? 'check' : 'copy'" class="size-3.5"></svg>
              {{ copied() ? 'Copié' : 'Copier' }}
            </button>
          }
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class AssistantMessageView {
  readonly message = input.required<AssistantMessage>();
  /** False while this answer is still being written. */
  readonly complete = input(true);

  protected readonly blocks = computed(() =>
    this.message().role === 'assistant' ? parseAssistantMarkdown(this.message().content) : [],
  );
  protected readonly done = computed(
    () => this.complete() && !this.message().failed && !!this.message().content,
  );
  protected readonly copied = signal(false);
  protected readonly profile = ASSISTANT_PROFILE;

  protected copy(): void {
    void navigator.clipboard?.writeText(this.message().content).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }
}
