import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import type { NextFunction, Request, Response } from 'express';
import { env } from './env.js';
import { WEB_DIST } from './site/site.controller.js';

/** Used by main.ts and by the API tests, so both run the same app. */
export function setup(app: NestExpressApplication) {
  const site = new URL(env.SITE_URL);
  app.set('trust proxy', 1); // Heroku's router: gives the real protocol and visitor IP
  if (env.NODE_ENV === 'production')
    app.use((req: Request, res: Response, next: NextFunction) =>
      req.protocol === site.protocol.slice(0, -1) && req.get('host') === site.host
        ? next()
        : res.redirect(301, site.origin + req.originalUrl),
    );
  app.useSecurityHeaders({
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }, // Nest's default sends no referrer, and YouTube's player needs one
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'https://i.ytimg.com'],
        'frame-src': ['https://www.youtube-nocookie.com'],
        'style-src': ["'self'", "'unsafe-inline'"], // highlighted code uses style attributes
      },
    },
  });
  app.enableCsrfProtection();
  app.useBodyParser('json', { limit: '1mb' }); // Express allows 100 KB, less than a long post
  app.use(compression());
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useStaticAssets(WEB_DIST, {
    index: false,
    setHeaders: (res, path) => {
      if (path.includes('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  });
  app.enableShutdownHooks();
  return app;
}
