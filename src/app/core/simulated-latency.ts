import { inject, Injectable, InjectionToken } from '@angular/core';
import { defer, timer } from 'rxjs';

export const RANDOM = new InjectionToken<() => number>('Random', {
  providedIn: 'root',
  factory: () => Math.random,
});

@Injectable({ providedIn: 'root' })
export class SimulatedLatency {
  private readonly random = inject(RANDOM);
  wait() {
    return defer(() => timer(200 + Math.floor(this.random() * 101)));
  }
}
