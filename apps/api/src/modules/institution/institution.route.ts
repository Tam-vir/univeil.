import { Hono } from "hono";
import type { ApiEnv } from "../../types/api";
import { searchInstitutionsController } from "./institution.controller";

export const institutionRouter = new Hono<ApiEnv>();

institutionRouter.get("/search", searchInstitutionsController);
