/**
 * Angular Reactive Forms implementation in TypeScript for React applications.
 * Implements FormControl, FormGroup, and Validators matching Angular's ReactiveFormsModule specifications.
 */

export type ValidationErrors = Record<string, any> | null;
export type ValidatorFn = (control: FormControl) => ValidationErrors;

export class Validators {
  static required(control: FormControl): ValidationErrors {
    const val = control.value;
    if (val === null || val === undefined) {
      return { required: true };
    }
    if (typeof val === 'string' && val.trim() === '') {
      return { required: true };
    }
    return null;
  }

  static minLength(length: number): ValidatorFn {
    return (control: FormControl): ValidationErrors => {
      const val = control.value;
      if (val === null || val === undefined || val === '') return null;
      const str = String(val).trim();
      return str.length < length
        ? { minlength: { requiredLength: length, actualLength: str.length } }
        : null;
    };
  }

  static maxLength(length: number): ValidatorFn {
    return (control: FormControl): ValidationErrors => {
      const val = control.value;
      if (val === null || val === undefined || val === '') return null;
      const str = String(val).trim();
      return str.length > length
        ? { maxlength: { requiredLength: length, actualLength: str.length } }
        : null;
    };
  }

  static pattern(pattern: RegExp | string): ValidatorFn {
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    return (control: FormControl): ValidationErrors => {
      const val = control.value;
      if (val === null || val === undefined || val === '') return null;
      const str = String(val).trim();
      return !regex.test(str)
        ? { pattern: { requiredPattern: regex.toString(), actualValue: str } }
        : null;
    };
  }
}

export class FormControl {
  private _value: any;
  private _errors: ValidationErrors = null;
  private _touched: boolean = false;
  private _dirty: boolean = false;
  private _validators: ValidatorFn[] = [];
  private _listeners: Array<() => void> = [];

  constructor(initialValue: any = '', validators: ValidatorFn[] = []) {
    this._value = initialValue;
    this._validators = validators;
    this.updateValueAndValidity({ emitEvent: false });
  }

  get value(): any {
    return this._value;
  }

  get errors(): ValidationErrors {
    return this._errors;
  }

  get valid(): boolean {
    return this._errors === null;
  }

  get invalid(): boolean {
    return this._errors !== null;
  }

  get touched(): boolean {
    return this._touched;
  }

  get untouched(): boolean {
    return !this._touched;
  }

  get dirty(): boolean {
    return this._dirty;
  }

  get pristine(): boolean {
    return !this._dirty;
  }

  setValue(val: any, options: { emitEvent?: boolean; markDirty?: boolean } = {}) {
    this._value = val;
    if (options.markDirty !== false) {
      this._dirty = true;
    }
    this.updateValueAndValidity(options);
  }

  markAsTouched(options: { emitEvent?: boolean } = {}) {
    this._touched = true;
    if (options.emitEvent !== false) {
      this.notifyListeners();
    }
  }

  markAsUntouched() {
    this._touched = false;
    this.notifyListeners();
  }

  markAsDirty() {
    this._dirty = true;
    this.notifyListeners();
  }

  markAsPristine() {
    this._dirty = false;
    this.notifyListeners();
  }

  hasError(errorCode: string): boolean {
    return !!(this._errors && this._errors[errorCode]);
  }

  getError(errorCode: string): any {
    return this._errors ? this._errors[errorCode] : null;
  }

  updateValueAndValidity(options: { emitEvent?: boolean } = {}) {
    let combinedErrors: ValidationErrors = null;
    for (const validator of this._validators) {
      const error = validator(this);
      if (error) {
        combinedErrors = { ...(combinedErrors || {}), ...error };
      }
    }
    this._errors = combinedErrors;
    if (options.emitEvent !== false) {
      this.notifyListeners();
    }
  }

  subscribe(listener: () => void): () => void {
    this._listeners.push(listener);
    return () => {
      this._listeners = this._listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    for (const listener of this._listeners) {
      listener();
    }
  }
}

export class FormGroup {
  controls: Record<string, FormControl>;
  private _listeners: Array<() => void> = [];

  constructor(controls: Record<string, FormControl>) {
    this.controls = controls;

    // Attach listeners so FormGroup updates when any control changes
    Object.values(this.controls).forEach((ctrl) => {
      ctrl.subscribe(() => {
        this.notifyListeners();
      });
    });
  }

  get(controlName: string): FormControl | null {
    return this.controls[controlName] || null;
  }

  get valid(): boolean {
    return Object.values(this.controls).every((ctrl) => ctrl.valid);
  }

  get invalid(): boolean {
    return Object.values(this.controls).some((ctrl) => ctrl.invalid);
  }

  get value(): Record<string, any> {
    const val: Record<string, any> = {};
    for (const key of Object.keys(this.controls)) {
      val[key] = this.controls[key].value;
    }
    return val;
  }

  get errors(): ValidationErrors {
    let errors: ValidationErrors = null;
    for (const key of Object.keys(this.controls)) {
      if (this.controls[key].errors) {
        errors = { ...(errors || {}), [key]: this.controls[key].errors };
      }
    }
    return errors;
  }

  markAllAsTouched() {
    Object.values(this.controls).forEach((ctrl) => {
      ctrl.markAsTouched({ emitEvent: false });
    });
    this.notifyListeners();
  }

  reset(values: Record<string, any> = {}) {
    Object.keys(this.controls).forEach((key) => {
      const ctrl = this.controls[key];
      const initial = values[key] !== undefined ? values[key] : '';
      ctrl.setValue(initial, { emitEvent: false, markDirty: false });
      ctrl.markAsUntouched();
      ctrl.markAsPristine();
    });
    this.notifyListeners();
  }

  subscribe(listener: () => void): () => void {
    this._listeners.push(listener);
    return () => {
      this._listeners = this._listeners.filter((l) => l !== listener);
    };
  }

  private notifyListeners() {
    for (const listener of this._listeners) {
      listener();
    }
  }
}
