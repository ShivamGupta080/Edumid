import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, finalize } from 'rxjs/operators';

/** Releases the ScopeGuard-checked-out DB client after the request settles. */
@Injectable()
export class DbClientReleaseInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest();
    return next.handle().pipe(
      finalize(() => {
        if (typeof req.releaseDbClient === 'function') req.releaseDbClient();
      }),
    );
  }
}
