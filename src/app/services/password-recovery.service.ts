import { Injectable, inject } from '@angular/core';
import { CustomerApiService } from './customer-api.service';

@Injectable({ providedIn: 'root' })
export class PasswordRecoveryService {
  private readonly api = inject(CustomerApiService);
  async requestLink(email: string): Promise<void> {
    await this.api.request('customers/auth/forgot-password', { email: this.email(email) });
  }
  async reset(email: string, token: string, newPassword: string): Promise<void> {
    if (!token || token.length > 8192) throw new Error('This reset link is invalid. Please request a new one.');
    if (newPassword.length < 8) throw new Error('Use a password with at least 8 characters.');
    await this.api.request('customers/auth/reset-password', { email: this.email(email), token, newPassword });
  }
  private email(value: string): string {
    const email = value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
    return email;
  }
}
