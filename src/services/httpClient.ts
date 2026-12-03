/**
 * Angular-like HttpClient implementation for TypeScript environments.
 * Provides .get<T>(), .post<T>() with Observable / Subscription semantics
 * and Promise support matching Angular's @angular/common/http client.
 */

export interface HttpHeaders {
  [header: string]: string;
}

export interface HttpParams {
  [param: string]: string | number | boolean;
}

export interface HttpRequestOptions {
  headers?: HttpHeaders;
  params?: HttpParams;
}

export interface Subscription {
  unsubscribe: () => void;
}

export interface Observer<T> {
  next?: (value: T) => void;
  error?: (err: any) => void;
  complete?: () => void;
}

export class Observable<T> {
  constructor(
    private subscribeFn: (observer: Observer<T>) => (() => void) | void
  ) {}

  subscribe(
    observerOrNext?: Observer<T> | ((value: T) => void),
    errorFn?: (err: any) => void,
    completeFn?: () => void
  ): Subscription {
    let observer: Observer<T>;
    if (typeof observerOrNext === 'function') {
      observer = {
        next: observerOrNext,
        error: errorFn,
        complete: completeFn,
      };
    } else {
      observer = observerOrNext || {};
    }

    let isUnsubscribed = false;
    const safeObserver: Observer<T> = {
      next: (val) => {
        if (!isUnsubscribed && observer.next) observer.next(val);
      },
      error: (err) => {
        if (!isUnsubscribed && observer.error) observer.error(err);
      },
      complete: () => {
        if (!isUnsubscribed && observer.complete) observer.complete();
      },
    };

    const cleanup = this.subscribeFn(safeObserver);
    return {
      unsubscribe: () => {
        isUnsubscribed = true;
        if (typeof cleanup === 'function') cleanup();
      },
    };
  }

  toPromise(): Promise<T> {
    return new Promise((resolve, reject) => {
      this.subscribe({
        next: (val) => resolve(val),
        error: (err) => reject(err),
      });
    });
  }
}

export class HttpClient {
  constructor(private baseUrl: string = '') {}

  get<T>(url: string, options?: HttpRequestOptions): Observable<T> {
    return new Observable<T>((observer) => {
      const controller = new AbortController();
      let fullUrl = url.startsWith('http') ? url : `${this.baseUrl}${url}`;

      if (options?.params) {
        const query = new URLSearchParams();
        Object.entries(options.params).forEach(([key, val]) => {
          if (val !== undefined && val !== null) {
            query.append(key, String(val));
          }
        });
        const qs = query.toString();
        if (qs) {
          fullUrl += (fullUrl.includes('?') ? '&' : '?') + qs;
        }
      }

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      };

      fetch(fullUrl, {
        method: 'GET',
        headers,
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
          }
          return response.json();
        })
        .then((data: T) => {
          observer.next?.(data);
          observer.complete?.();
        })
        .catch((err) => {
          if (err.name !== 'AbortError') {
            observer.error?.(err);
          }
        });

      return () => {
        controller.abort();
      };
    });
  }

  post<T>(url: string, body: any, options?: HttpRequestOptions): Observable<T> {
    return new Observable<T>((observer) => {
      const controller = new AbortController();
      const fullUrl = url.startsWith('http') ? url : `${this.baseUrl}${url}`;

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      };

      fetch(fullUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP Error ${response.status}: ${response.statusText}`);
          }
          return response.json();
        })
        .then((data: T) => {
          observer.next?.(data);
          observer.complete?.();
        })
        .catch((err) => {
          if (err.name !== 'AbortError') {
            observer.error?.(err);
          }
        });

      return () => {
        controller.abort();
      };
    });
  }
}

// Default singleton instance
export const httpClient = new HttpClient();
