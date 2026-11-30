import { ChangeDetectionStrategy, Component } from '@angular/core';

import { AssistantChatStore } from '@features/assistant/assistant-chat.store';
import { AssistantChat } from '@features/assistant/components/assistant-chat';

/**
 * On a phone the chat takes the screen between the header (64px), the page padding and the
 * bottom tab bar; from md it is a tall card.
 */
@Component({
  selector: 'app-assistant-page',
  imports: [AssistantChat],
  providers: [AssistantChatStore],
  template: `
    <div class="mx-auto flex max-w-3xl flex-col gap-4">
      <div class="hidden sm:block">
        <span class="text-overline text-accent-text">Assistant IA</span>
        <h1 class="text-h2 text-primary">Une question sur votre voiture ? Demandez à Samir</h1>
        <p class="mt-1 text-body text-foreground-secondary">
          Samir Soupape, notre assistant IA, connaît vos véhicules et leur entretien. Il vous aide à
          comprendre un symptôme et à choisir le bon service.
        </p>
      </div>
      <app-assistant-chat
        class="h-[calc(100dvh-64px-64px-env(safe-area-inset-bottom)-4rem)] min-h-[420px] sm:h-[72vh] sm:min-h-[520px]"
      />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssistantPage {}
