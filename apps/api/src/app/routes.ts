import { Router } from "express";
import { healthRoutes } from "../modules/health/presentation/health.routes.js";

const apiV1Router: Router = Router();

// Mount Health Check endpoint (/api/v1/health)
apiV1Router.use("/", healthRoutes);

export const v1Router: Router = apiV1Router;
