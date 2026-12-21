import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';

@Injectable({ providedIn: 'root' })
export class AlertService {
  private readonly theme = { confirmButtonColor: '#53174D', cancelButtonColor: '#796C79', iconColor: '#F89C24', buttonsStyling: true };
  show(text: string, icon: 'error' | 'warning' | 'info' = 'error'): void {
    void Swal.fire({ ...this.theme, target: document.querySelector<HTMLElement>('dialog[open]:not(.request-loader-modal)') || 'body', text, icon, title: icon === 'error' ? 'Unable to continue' : icon === 'warning' ? 'Please check' : 'Good to know', confirmButtonText: 'Got it', heightAuto: false });
  }
  async confirmTotal(total: string): Promise<boolean> {
    const result = await Swal.fire({ ...this.theme, icon: 'info', title: 'Your updated total',
      text: `Current prices and delivery fees bring your total to ${total}. Place your order?`,
      confirmButtonText: 'Place order', cancelButtonText: 'Keep shopping', showCancelButton: true, heightAuto: false });
    return result.isConfirmed;
  }
}
