import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DataStore, errorText } from '../data/store';
import { Equipment, EQUIPMENT_TYPES, EquipmentType } from '../models';
import { ToastService } from '../shared/toast';

/** فورم إضافة/تعديل معدة */
@Component({
  selector: 'app-equipment-form',
  template: `
    <form class="panel form-panel" (submit)="$event.preventDefault(); save()" novalidate>
      <h2>{{ item() ? 'تعديل المعدة' : 'معدة جديدة' }}</h2>
      <div class="field">
        <span>نوعها</span>
        <div class="tiles three">
          @for (t of types; track t.value) {
            <button type="button" class="tile small" [class.on]="type() === t.value" (click)="type.set(t.value)">
              <span class="tile-icon">{{ t.icon }}</span><strong>{{ t.label }}</strong>
            </button>
          }
        </div>
      </div>
      <div class="fields">
        <label class="field">
          <span>اسمها</span>
          <input [value]="name()" (input)="name.set($any($event.target).value)" placeholder="مثلاً: حفار كوماتسو 1" />
          @if (tried() && !name().trim()) { <span class="field-error">اكتب اسم المعدة</span> }
        </label>
        <label class="field">
          <span>رقم اللوحة أو الكود <small class="muted">(اختياري)</small></span>
          <input [value]="code()" (input)="code.set($any($event.target).value)" placeholder="مثلاً: ن ق ل 1234" />
        </label>
        <label class="field wide">
          <span>ملاحظات <small class="muted">(اختياري)</small></span>
          <textarea rows="2" [value]="notes()" (input)="notes.set($any($event.target).value)"></textarea>
        </label>
      </div>
      <div class="form-actions">
        <button type="submit" class="btn big primary" [disabled]="saving()">{{ saving() ? 'بنحفظ…' : 'احفظ' }}</button>
        <button type="button" class="btn big" (click)="done.emit(null)">إلغاء</button>
      </div>
    </form>
  `,
})
export class EquipmentForm {
  private readonly store = inject(DataStore);
  private readonly toast = inject(ToastService);
  readonly item = input<Equipment | null>(null);
  readonly done = output<Equipment | null>();

  protected readonly types = EQUIPMENT_TYPES;
  protected readonly type = signal<EquipmentType>('excavator');
  protected readonly name = signal('');
  protected readonly code = signal('');
  protected readonly notes = signal('');
  protected readonly saving = signal(false);
  protected readonly tried = signal(false);

  constructor() {
    effect(() => {
      const it = this.item();
      untracked(() => {
        this.type.set(it?.type ?? 'excavator');
        this.name.set(it?.name ?? '');
        this.code.set(it?.code ?? '');
        this.notes.set(it?.notes ?? '');
      });
    });
  }

  protected async save() {
    this.tried.set(true);
    if (!this.name().trim()) return;
    this.saving.set(true);
    try {
      const saved = await this.store.saveEquipment({
        id: this.item()?.id,
        name: this.name().trim(),
        type: this.type(),
        code: this.code().trim() || null,
        notes: this.notes().trim() || null,
      });
      this.toast.ok('اتحفظت المعدة');
      this.done.emit(saved);
    } catch (e) {
      this.toast.error('ماتحفظتش: ' + errorText(e));
    } finally {
      this.saving.set(false);
    }
  }
}
