import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * White surface with a hairline border. Its 24px padding is in the components layer (styles.css),
 * so `class="p-0"` gives a card whose rows and header reach the border.
 */
@Component({
  selector: 'app-card',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block ac-card rounded-card border border-border-subtle bg-surface shadow-card' },
})
export class Card {}
