import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Friendly replacement for a section whose data could not be loaded. */
@Component({
  selector: 'app-load-error',
  standalone: true,
  template: `
    <div class="load-error" [class.load-error--compact]="compact" role="alert">
      <img src="assets/images/logo/brand-smile.png" alt="" />
      <h3>{{ heading }}</h3>
      <p>{{ message }}</p>
      <button type="button" (click)="retry.emit()"><i class="ph ph-arrow-clockwise" aria-hidden="true"></i> Try again</button>
    </div>
  `,
  styles: [`
    :host { display:block; }
    .load-error { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:320px; padding:40px 24px; border:1px solid #EDE5EC; border-radius:var(--corner-card); background:#FAF8FB; text-align:center; }
    .load-error--compact { min-height:200px; padding:24px; }
    img { width:64px; height:auto; margin-bottom:16px; }
    .load-error--compact img { width:48px; margin-bottom:12px; }
    h3 { margin:0 0 8px; color:#53174D; font-size:20px; line-height:1.3; }
    .load-error--compact h3 { font-size:17px; }
    p { max-width:420px; margin:0 0 20px; color:#6F596A; font-size:14px; line-height:1.6; }
    button { display:inline-flex; align-items:center; gap:8px; min-height:44px; padding:0 22px; border:0; border-radius:999px; background:var(--brand-action,#6B2563); color:#fff; font-size:14px; font-weight:600; }
    button:hover { background:var(--brand-action-hover,#5C1F55); }
    button:focus-visible { outline:2px solid #F89C24; outline-offset:2px; }
  `],
})
export class LoadErrorComponent {
  @Input() heading = "We couldn't load this right now";
  @Input() message = '';
  @Input() compact = false;
  @Output() readonly retry = new EventEmitter<void>();
}
