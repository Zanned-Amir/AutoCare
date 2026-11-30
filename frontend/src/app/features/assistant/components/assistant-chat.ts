import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { Button, Icon, IconName } from '@shared/ui';
import { AssistantChatStore } from '../assistant-chat.store';
import { ASSISTANT_PROFILE } from '../assistant.profile';
import { AssistantAvatar } from './assistant-avatar';
import { AssistantMessageView } from './assistant-message';

const SUGGESTIONS: { icon: IconName; text: string }[] = [
  { icon: 'disc', text: 'Ma voiture fait un bruit en freinant' },
  { icon: 'droplet', text: 'Quand faire la vidange de ma voiture ?' },
  { icon: 'gauge', text: 'Un voyant orange s’est allumé, que faire ?' },
  { icon: 'battery', text: 'Ma voiture a du mal à démarrer le matin' },
];

/**
 * Chat with the AI assistant. Needs AssistantChatStore from the page. The host fills the
 * height its parent gives it: the messages scroll, the input stays at the bottom.
 */
@Component({
  selector: 'app-assistant-chat',
  imports: [AssistantAvatar, AssistantMessageView, Button, Icon],
  template: `
    <div
      class="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3 md:px-5"
    >
      <div class="flex min-w-0 items-center gap-3">
        <app-assistant-avatar [size]="44" />
        <div class="min-w-0">
          <p class="truncate text-label text-foreground">{{ profile.name }}</p>
          <p class="flex items-center gap-1.5 text-caption text-foreground-muted">
            <span
              [class]="
                store.streaming()
                  ? 'size-2 rounded-full bg-accent motion-safe:animate-pulse'
                  : 'size-2 rounded-full bg-success'
              "
            ></span>
            {{ store.streaming() ? 'Samir écrit…' : profile.role }}
          </p>
        </div>
      </div>
      @if (!store.isEmpty()) {
        <button
          appButton
          variant="ghost"
          size="sm"
          type="button"
          (click)="store.clearConversation()"
        >
          <svg appIcon name="reset" class="mr-1.5 size-4"></svg>Nouvelle
        </button>
      }
    </div>

    <div
      #scroller
      class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-y-contain bg-background-subtle px-3 py-4 md:px-5"
      role="log"
      aria-live="polite"
      aria-label="Conversation avec l’assistant"
    >
      @for (message of store.messages(); track message.id; let last = $last) {
        <app-assistant-message [message]="message" [complete]="!(last && store.streaming())" />
      } @empty {
        <div class="m-auto flex max-w-md flex-col items-center px-2 py-6 text-center">
          <app-assistant-avatar [size]="96" />
          <h2 class="mt-4 text-h4 text-foreground">Salut, moi c’est {{ profile.name }} !</h2>
          <p class="mt-1 text-body-sm text-foreground-secondary">
            Un bruit bizarre, un voyant qui s’allume, une vidange à prévoir : racontez-moi tout, je
            vous dis quoi vérifier et quel service réserver. Pour réserver, vous gardez la main.
          </p>
          <div class="mt-5 grid w-full gap-2 sm:grid-cols-2">
            @for (suggestion of suggestions; track suggestion.text) {
              <button
                type="button"
                class="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-left text-body-sm text-foreground transition-colors hover:border-primary hover:bg-primary-subtle"
                (click)="ask(suggestion.text)"
              >
                <svg appIcon [name]="suggestion.icon" class="size-4 shrink-0 text-primary"></svg>
                {{ suggestion.text }}
              </button>
            }
          </div>
        </div>
      }
    </div>

    <div class="border-t border-border-subtle bg-surface px-3 pt-3 pb-3 md:px-5">
      @if (store.error(); as message) {
        <p
          class="mb-2 rounded-xl border border-error bg-error-subtle px-3 py-2 text-caption text-error"
          role="alert"
        >
          {{ message }}
        </p>
      }
      <form
        class="flex items-end gap-2 rounded-[24px] border border-border bg-background-subtle p-1.5 pl-4 focus-within:border-accent focus-within:bg-surface"
        (submit)="send($event)"
        novalidate
      >
        <label class="sr-only" for="assistant-input">Votre question</label>
        <textarea
          #input
          id="assistant-input"
          rows="1"
          maxlength="2000"
          class="max-h-36 min-h-10 flex-1 resize-none bg-transparent py-2 text-body text-foreground placeholder:text-foreground-muted focus:outline-none"
          placeholder="Écrivez à Samir…"
          enterkeyhint="send"
          [value]="draft()"
          (input)="onInput($any($event.target))"
          (keydown.enter)="onEnter($any($event))"
        ></textarea>
        @if (store.streaming()) {
          <button
            type="button"
            class="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background"
            aria-label="Arrêter la réponse"
            (click)="store.stopAssistantAnswer()"
          >
            <span class="size-3 rounded-sm bg-background"></span>
          </button>
        } @else {
          <button
            type="submit"
            class="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
            aria-label="Envoyer"
            [disabled]="!canSend()"
          >
            <svg appIcon name="send" class="size-4"></svg>
          </button>
        }
      </form>
      <p class="mt-2 px-1 text-center text-caption text-foreground-muted">
        Réponses générées par une IA. En cas de danger (freins, direction, fumée), arrêtez-vous et
        contactez un garage.
      </p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-h-0 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface shadow-card',
  },
})
export class AssistantChat {
  protected readonly store = inject(AssistantChatStore);
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private readonly input = viewChild<ElementRef<HTMLTextAreaElement>>('input');

  protected readonly suggestions = SUGGESTIONS;
  protected readonly profile = ASSISTANT_PROFILE;
  protected readonly draft = signal('');
  protected readonly canSend = computed(
    () => this.draft().trim().length > 0 && !this.store.streaming(),
  );

  constructor() {
    // Follow the answer as it is written.
    effect(() => {
      const last = this.store.messages().at(-1)?.content.length ?? 0;
      const element = this.scroller()?.nativeElement;
      if (element && last >= 0) queueMicrotask(() => (element.scrollTop = element.scrollHeight));
    });
  }

  protected ask(question: string): void {
    void this.store.sendAssistantMessage(question);
  }

  /** The box grows with the text, up to its max height. */
  protected onInput(element: HTMLTextAreaElement): void {
    this.draft.set(element.value);
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }

  /** Enter sends, Shift+Enter goes to a new line. */
  protected onEnter(event: KeyboardEvent): void {
    if (event.shiftKey || event.isComposing) return;
    this.send(event);
  }

  protected send(event: Event): void {
    event.preventDefault();
    if (!this.canSend()) return;
    const text = this.draft();
    this.draft.set('');
    const element = this.input()?.nativeElement;
    if (element) element.style.height = 'auto';
    void this.store.sendAssistantMessage(text);
  }
}
