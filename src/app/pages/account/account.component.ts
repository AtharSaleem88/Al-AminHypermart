import { LoadErrorComponent } from '../../component/load-error.component';
import { ProductImageDirective } from '../../component/product-image.directive';
import { NavigationContextService } from '../../services/navigation-context.service';
import { Component, computed, effect, untracked, inject, signal, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { AccountService, OtpChallenge, accountAddress } from '../../services/account.service';
import { PasswordRecoveryService } from '../../services/password-recovery.service';
import { StorefrontService } from '../../services/storefront.service';
import { CartService } from '../../services/cart.service';
import { OrderReceipt, OrderService, orderPaymentLabel, orderStatusLabel } from '../../services/order.service';

/** One emailed code: how to send it, and what a correct code does. */
interface OtpRequest { email: string; action: string; send: () => Promise<OtpChallenge>; verify: (code: string) => Promise<void>; done: () => unknown; }

@Component({ selector: 'app-account', imports: [LoadErrorComponent, ProductImageDirective, CommonModule, RouterLink, ReactiveFormsModule], templateUrl: './account.component.html', styleUrls: ['./account.component.scss','./account-dashboard.scss'] })
export class AccountComponent implements OnDestroy {
  readonly paymentLabel=orderPaymentLabel;
  readonly statusLabel=orderStatusLabel;
  get accountTabFragment(): string | undefined { return typeof window !== 'undefined' && window.matchMedia('(max-width: 991px)').matches ? 'account-content' : undefined; }
  readonly account = inject(AccountService);
  readonly orders = inject(OrderService);
  readonly storefront=inject(StorefrontService);
  private readonly cart = inject(CartService);
  readonly reordered = signal('');
  private readonly router = inject(Router);
  private readonly navigation=inject(NavigationContextService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly recovery = inject(PasswordRecoveryService);
  private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  private readonly routeData = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  readonly registering = computed(() => this.routeData()['mode'] === 'register');
  readonly resetting = computed(() => this.routeData()['mode'] === 'reset' || !!(this.queryParams().get('token') && this.queryParams().get('email')));
  readonly recovering = computed(() => this.resetting() || this.routeData()['mode'] === 'forgot');
  readonly recoveryForm = this.fb.group({ email: ['', [Validators.required, Validators.email]], password: ['', [Validators.minLength(8)]], confirm: [''] });
  readonly recoverySuccess = signal(false);
  readonly view = computed(() => this.routeData()['view'] ?? 'details');
  readonly history = computed(() => { this.account.user(); return this.orders.accountHistory(); });
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  @ViewChild('otpDialog') otpDialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('otpInput') otpInput!: ElementRef<HTMLInputElement>;
  readonly otpForm = this.fb.group({ code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]] });
  readonly otpEmail = signal('');
  readonly otpSeconds = signal(0);
  readonly otpTime = computed(() => `${Math.floor(this.otpSeconds() / 60)}:${String(this.otpSeconds() % 60).padStart(2, '0')}`);
  readonly otpError = signal('');
  readonly otpOpen = signal(false);
  readonly otpAction = signal('');
  private otpRequest: OtpRequest | null = null;
  private otpDeadline = 0;
  private otpTimer?: ReturnType<typeof setInterval>;
  showPassword = false;
  readonly authForm = this.fb.group({ name: [''], phone:[''], email: ['', [Validators.required, Validators.email]], password: ['', [Validators.required, Validators.minLength(8)]], confirm: [''] });
  readonly profileForm = this.fb.group({ name: ['', [Validators.required, Validators.pattern(/\S/)]], phone: ['', Validators.pattern(/^$|^\+?[\d\s()-]{10,20}$/)], address: [''] });
  readonly changing = signal<'email' | 'password' | null>(null);
  readonly securityError = signal('');
  readonly securityMessage = signal('');
  readonly emailForm = this.fb.group({ email: ['', [Validators.required, Validators.email]], password: ['', [Validators.required, Validators.maxLength(128)]] });
  readonly passwordForm = this.fb.group({ password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]], confirm: [''] });
  constructor() {
    effect(() => { if (this.account.ready() && this.account.user() && this.routeData()['auth'] && !this.busy()) untracked(()=>void this.navigation.returnAfterLogin(this.returnPath,this.resumeBasket)); });
    effect(() => {
      const user = this.account.user();
      if (!user) this.profileForm.reset();
      // A session renewal or email change must not discard details the customer is still typing.
      else if (this.profileForm.pristine) this.profileForm.patchValue({ ...user, address: accountAddress(user) });
    });
    effect(()=>{ if(this.account.user() && this.view()==='orders') untracked(()=>void this.orders.loadHistory(true)); });
    effect(() => {
      this.routeData(); this.error.set(''); this.message.set('');
      this.authForm.controls.password.setValidators(this.registering() ? [Validators.required, Validators.minLength(8), Validators.maxLength(128)] : [Validators.required, Validators.maxLength(128)]);
      this.authForm.controls.phone.setValidators(this.registering() ? [Validators.required, Validators.pattern(/^\+?[\d\s()-]{10,20}$/)] : []);
      this.authForm.controls.phone.updateValueAndValidity();
      // Coming from checkout, the email typed there is filled in.
      this.authForm.reset({ email: untracked(() => this.orders.checkoutDraft?.()?.email) ?? '' });
      this.closeOtp(); this.startChange(null);
    });
    effect(() => {
      this.routeData(); const params = this.queryParams();
      this.recoverySuccess.set(false);
      this.recoveryForm.reset({ email: params.get('email') ?? '' });
    });
  }
  get resumeBasket():boolean { return this.returnPath.split('?')[0]!=='/checkout' && this.queryParams().get('basket')==='1'; }
  get returnPath():string {
    const requested=this.navigation.safeDestination(this.queryParams().get('returnTo'));
    if(requested)return requested;
    if(!this.routeData()['auth'] && this.router.url.startsWith('/account'))return this.router.url;
    return this.navigation.previousPage();
  }
  async recoverPassword(): Promise<void> {
    if (this.busy()) return;
    this.error.set(''); this.recoveryForm.markAllAsTouched();
    const values = this.recoveryForm.getRawValue();
    if (this.recoveryForm.controls.email.invalid) { this.error.set('Enter a valid email address.'); return; }
    if (this.resetting() && (values.password.length < 8 || values.password !== values.confirm)) { this.error.set('Use at least 8 characters and make sure both passwords match.'); return; }
    this.busy.set(true);
    try {
      if (this.resetting()) {
        await this.recovery.reset(values.email, this.queryParams().get('token') ?? '', values.password);
      } else await this.recovery.requestLink(values.email);
      this.recoveryForm.reset(); this.recoverySuccess.set(true);
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'Password recovery could not be completed.'); }
    finally { this.busy.set(false); }
  }
  invalid(field: keyof typeof this.authForm.controls): boolean { const control = this.authForm.controls[field]; return control.invalid && control.touched; }
  openBasket(): void { this.cart.openDrawer(); }
  async authenticate(): Promise<void> {
    if (this.busy()) return;
    this.authForm.markAllAsTouched(); this.error.set('');
    const values = this.authForm.getRawValue();
    if (this.authForm.invalid) { this.error.set(this.registering() ? 'Please enter a valid email and a password of at least 8 characters.' : 'Please enter a valid email address and your password.'); return; }
    if (this.registering() && (!values.name.trim() || values.password !== values.confirm)) { this.error.set(!values.name.trim() ? 'Please enter your full name.' : 'Your passwords do not match.'); return; }
    this.busy.set(true);
    try {
      if (this.registering()) {
        const name = values.name.trim(), email = values.email.trim().toLowerCase();
        await this.openOtp({
          email, action: 'Verify & create account',
          send: () => this.account.sendOtp(email, name, values.password, values.phone),
          verify: code => this.account.register(name, email, values.password, code, values.phone),
          done: () => { this.authForm.reset(); return this.navigation.returnAfterLogin(this.returnPath,this.resumeBasket); },
        });
        this.authForm.patchValue({ password: '', confirm: '' });
        return;
      }
      await this.account.login(values.email, values.password);
      this.authForm.controls.phone.setValidators(this.registering() ? [Validators.required, Validators.pattern(/^\+?[\d\s()-]{10,20}$/)] : []);
      this.authForm.controls.phone.updateValueAndValidity();
      this.authForm.reset();
      await this.navigation.returnAfterLogin(this.returnPath,this.resumeBasket);
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'We could not sign you in. Please try again.'); }
    finally { this.busy.set(false); }
  }
  startChange(change: 'email' | 'password' | null): void {
    this.changing.set(change); this.securityError.set(''); this.securityMessage.set('');
    this.emailForm.reset(); this.passwordForm.reset();
  }
  async changeEmail(): Promise<void> {
    this.emailForm.markAllAsTouched();
    const values = this.emailForm.getRawValue(), email = values.email.trim().toLowerCase();
    const problem = this.emailForm.controls.email.invalid ? 'Enter a valid new email address.'
      : email === this.account.user()?.email.toLowerCase() ? 'This is already your account email.'
      : this.emailForm.invalid ? 'Enter your current password.' : '';
    await this.requestChange(problem, {
      email, action: 'Verify & change email',
      send: () => this.account.sendEmailOtp(email, values.password),
      verify: code => this.account.changeEmail(email, code),
      done: () => { this.startChange(null); this.securityMessage.set('Your email has been changed. Use it the next time you sign in.'); },
    });
  }
  async changePassword(): Promise<void> {
    this.passwordForm.markAllAsTouched();
    const { password, confirm } = this.passwordForm.getRawValue();
    const problem = this.passwordForm.invalid ? 'Use a password of 8 to 128 characters.' : password !== confirm ? 'Your passwords do not match.' : '';
    await this.requestChange(problem, {
      email: this.account.user()?.email ?? '', action: 'Verify & change password',
      send: () => this.account.sendPasswordOtp(),
      verify: code => this.account.changePassword(password, code),
      done: () => { this.startChange(null); this.securityMessage.set('Your password has been changed. Other devices will need to sign in again.'); },
    });
  }
  private async requestChange(problem: string, request: OtpRequest): Promise<void> {
    if (this.busy()) return;
    this.securityError.set(problem);
    if (problem) return;
    this.busy.set(true);
    try { await this.openOtp(request); }
    catch (error) { this.securityError.set(error instanceof Error ? error.message : 'The code could not be sent. Please try again.'); }
    finally { this.busy.set(false); }
  }
  private async openOtp(request: OtpRequest): Promise<void> {
    this.startOtpCountdown(await request.send());
    this.otpRequest = request; this.otpEmail.set(request.email); this.otpAction.set(request.action);
    this.otpOpen.set(true); this.otpDialog.nativeElement.showModal();
    this.otpInput.nativeElement.focus();
  }
  private startOtpCountdown(challenge: { expiresAt: string; serverTime: string }): void {
    const remaining = Date.parse(challenge.expiresAt) - Date.parse(challenge.serverTime);
    if (!Number.isFinite(remaining) || remaining <= 0) throw new Error('This code has already expired. Please request a new one.');
    clearInterval(this.otpTimer); this.otpForm.reset(); this.otpError.set('');
    this.otpDeadline = Date.now() + Math.min(60000, remaining);
    const tick = () => {
      this.otpSeconds.set(Math.max(0, Math.ceil((this.otpDeadline - Date.now()) / 1000)));
      if (!this.otpSeconds()) { clearInterval(this.otpTimer); this.otpForm.reset(); }
    };
    tick(); this.otpTimer = setInterval(tick, 250);
  }
  async verifyOtp(): Promise<void> {
    const request = this.otpRequest;
    if (this.busy() || !request) return;
    this.otpForm.markAllAsTouched(); this.otpError.set('');
    if (Date.now() >= this.otpDeadline) { this.otpSeconds.set(0); this.otpError.set('Your code has expired. Request a new code.'); return; }
    if (this.otpForm.invalid) { this.otpError.set('Enter the six-digit code from your email.'); return; }
    this.busy.set(true);
    try {
      await request.verify(this.otpForm.controls.code.value);
      this.closeOtp(); await request.done();
    } catch (error) { this.otpError.set(error instanceof Error ? error.message : 'Verification could not be completed. Please try again.'); }
    finally { this.busy.set(false); }
  }
  async resendOtp(): Promise<void> {
    const request = this.otpRequest;
    if (this.busy() || this.otpSeconds() > 0 || !request) return;
    this.busy.set(true); this.otpError.set('');
    try { this.startOtpCountdown(await request.send()); this.otpInput.nativeElement.focus(); }
    catch (error) { this.otpError.set(error instanceof Error ? error.message : 'The code could not be sent. Please try again.'); }
    finally { this.busy.set(false); }
  }
  onOtpCancel(event: Event): void { event.preventDefault(); if (!this.busy()) this.closeOtp(); }
  closeOtp(): void {
    if (this.otpDialog?.nativeElement.open) this.otpDialog.nativeElement.close();
    clearInterval(this.otpTimer); this.otpRequest = null; this.otpForm.reset();
    this.otpOpen.set(false); this.otpSeconds.set(0); this.otpError.set('');
  }
  ngOnDestroy(): void { this.closeOtp(); }
  async reorder(order:OrderReceipt):Promise<void> {
    if(this.busy() || this.reordered()===order.id)return;
    this.busy.set(true);this.error.set('');this.message.set('');
    let added=0;const unavailable:string[]=[];
    try {
      for(const item of order.items){
        const product=await this.storefront.product(item.id).catch(()=>null);
        if(!product || product.inStock!==true){unavailable.push(item.name);continue;}
        this.cart.addItem({id:product.id,name:product.title,price:product.price,image:product.image,category:product.department},item.quantity);added+=item.quantity;
      }
      if(!added){this.error.set('These products are currently unavailable. Please browse the shop for alternatives.');return;}
      this.reordered.set(order.id);this.message.set(`${added} items added to your basket.${unavailable.length?' Unavailable: '+unavailable.join(', '):''}`);
    } finally {this.busy.set(false);}
  }  async saveDetails(): Promise<void> {
    if (this.busy()) return;
    this.profileForm.markAllAsTouched(); this.message.set(''); this.error.set('');
    if (this.profileForm.invalid) { this.error.set('Please check your name and phone number.'); return; }
    this.busy.set(true);
    try { await this.account.update({ ...this.profileForm.getRawValue(), email: this.account.user()?.email ?? '', city: '' }); this.profileForm.markAsPristine(); this.message.set('Your account details have been saved.'); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Your changes could not be saved.'); }
    finally { this.busy.set(false); }
  }
  async logout(): Promise<void> { try { this.account.logout(); await this.router.navigateByUrl('/login'); } catch { this.error.set('Sign out could not be completed. Please try again.'); } }
}

