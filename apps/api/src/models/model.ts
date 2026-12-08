import { model, models, type Model, type Schema } from "mongoose";

export function defineModel<T>(name: string, schema: Schema<T>): Model<T> {
  const existingModel = models[name] as Model<T> | undefined;
  return existingModel ?? model<T>(name, schema);
}
