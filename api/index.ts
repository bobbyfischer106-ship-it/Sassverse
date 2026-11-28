import type { Request, Response } from 'express';
import { createSassverseServer } from '../src/server/app.ts';

let appInstance: ReturnType<typeof createSassverseServer>['app'] | null = null;

function getApp() {
  if (!appInstance) {
    appInstance = createSassverseServer().app;
  }
  return appInstance;
}

export default function handler(req: Request, res: Response) {
  return getApp()(req, res);
}
